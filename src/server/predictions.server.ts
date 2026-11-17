import type { Prediction } from "@/lib/types";

import { query } from "./db.server";
import { getProvider } from "./market";

export interface NewPrediction {
  symbol: string;
  direction: "above" | "below";
  target: number;
  /** YYYY-MM-DD */
  dueDate: string;
}

async function priceNow(symbol: string): Promise<number | null> {
  try {
    return (await getProvider().quotes())[`c:${symbol}`]?.price ?? null;
  } catch {
    return null;
  }
}

/** Stores the call with the price at the time it was made, so it can be judged fairly later. */
export async function savePrediction(postId: string, userId: string, p: NewPrediction) {
  const price = await priceNow(p.symbol);
  await query(
    `insert into predictions (post_id, user_id, symbol, direction, target, due_date, price_at_call)
     values ($1,$2,$3,$4,$5,$6,$7)`,
    [postId, userId, p.symbol, p.direction, p.target, p.dueDate, price],
  );
}

/**
 * Judges calls whose date has passed, using the first price available once they are due. There is
 * no background job, so this runs when people load the app; a call is judged at that later price,
 * which the UI states ("checked on …"). Calls with no price available stay pending.
 */
export async function resolveDuePredictions(): Promise<void> {
  try {
    const due = await query<{ post_id: string; symbol: string; direction: string; target: string }>(
      `select post_id, symbol, direction, target::text from predictions
        where outcome = 'pending' and due_date < current_date limit 50`,
    );
    if (due.rows.length === 0) return;
    for (const r of due.rows) {
      const price = await priceNow(r.symbol);
      if (price === null) continue;
      const target = Number(r.target);
      const hit = r.direction === "above" ? price >= target : price <= target;
      await query(
        `update predictions set outcome = $2, resolved_price = $3, resolved_at = now()
          where post_id = $1 and outcome = 'pending'`,
        [r.post_id, hit ? "hit" : "miss", price],
      );
    }
  } catch {
    /* best-effort */
  }
}

export type { Prediction };
