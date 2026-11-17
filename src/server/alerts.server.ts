import type { Me } from "@/lib/api-types";
import { companyBySymbol } from "@/data/companies";

import { gate } from "./common.server";
import { query } from "./db.server";
import { ActionError } from "./errors";
import { getProvider } from "./market";
import { notify } from "./notify.server";

export interface PriceAlert {
  id: number;
  symbol: string;
  direction: "above" | "below";
  level: number;
  triggered: boolean;
}

const MAX_OPEN = 10;

export async function listAlerts(me: Me, symbol?: string): Promise<PriceAlert[]> {
  const { rows } = await query<{
    id: string;
    symbol: string;
    direction: "above" | "below";
    level: string;
    triggered_at: Date | null;
  }>(
    `select id::text, symbol, direction, level::text, triggered_at from price_alerts
      where user_id = $1 and ($2::text is null or symbol = $2)
      order by created_at desc limit 50`,
    [me.id, symbol ?? null],
  );
  return rows.map((r) => ({
    id: Number(r.id),
    symbol: r.symbol,
    direction: r.direction,
    level: Number(r.level),
    triggered: r.triggered_at !== null,
  }));
}

export async function createAlert(
  me: Me,
  data: { symbol: string; direction: "above" | "below"; level: number },
) {
  await gate(me, "misc");
  const open = await query<{ n: number }>(
    "select count(*)::int as n from price_alerts where user_id = $1 and triggered_at is null",
    [me.id],
  );
  if ((open.rows[0]?.n ?? 0) >= MAX_OPEN)
    throw new ActionError(`You can have up to ${MAX_OPEN} active alerts. Remove one first.`, 409);
  await query("insert into price_alerts (user_id, symbol, direction, level) values ($1,$2,$3,$4)", [
    me.id,
    data.symbol,
    data.direction,
    data.level,
  ]);
}

export async function deleteAlert(me: Me, id: number) {
  await query("delete from price_alerts where id = $1 and user_id = $2", [id, me.id]);
}

/**
 * Fires this user's alerts whose level has been crossed. Called when the user loads or refreshes
 * the app, so an alert is delivered the next time they are around (there is no background job).
 * Never throws: a missing quote feed just means nothing fires yet.
 */
export async function checkAlerts(me: Me): Promise<void> {
  try {
    const { rows } = await query<{
      id: string;
      symbol: string;
      direction: "above" | "below";
      level: string;
    }>(
      "select id::text, symbol, direction, level::text from price_alerts where user_id = $1 and triggered_at is null",
      [me.id],
    );
    if (rows.length === 0) return;
    const quotes = await getProvider().quotes();
    for (const a of rows) {
      const price = quotes[`c:${a.symbol}`]?.price;
      if (price === undefined) continue;
      const level = Number(a.level);
      if (a.direction === "above" ? price < level : price > level) continue;
      const done = await query(
        "update price_alerts set triggered_at = now() where id = $1 and triggered_at is null",
        [a.id],
      );
      if (!done.rowCount) continue;
      const name = companyBySymbol(a.symbol)?.name ?? a.symbol;
      await notify({
        userId: me.id,
        kind: "alert",
        text: `${name} is ${a.direction === "above" ? "above" : "below"} ₹${level} (now ₹${price.toFixed(2)})`,
        toKind: "stock",
        toId: a.symbol,
        dedupeKey: `alert:${a.id}`,
      });
    }
  } catch {
    /* alerts are best-effort */
  }
}
