import { Link } from "@tanstack/react-router";
import {
  ArrowBigUp,
  AtSign,
  Bell,
  BellRing,
  Building2,
  FileText,
  Info,
  ShieldAlert,
  UserPlus,
  MessageSquareReply,
  TrendingUp,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useKaasu } from "@/lib/store";
import { timeAgo } from "@/lib/time";
import type { DemoNotification } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICON: Record<DemoNotification["kind"], typeof Bell> = {
  reply: MessageSquareReply,
  comment: MessageSquareReply,
  upvote: ArrowBigUp,
  company: Building2,
  community: TrendingUp,
  research: FileText,
  follow: UserPlus,
  moderation: ShieldAlert,
  system: Info,
  mention: AtSign,
  alert: BellRing,
};

function NotificationLink({
  n,
  children,
  onClick,
}: {
  n: DemoNotification;
  children: React.ReactNode;
  onClick: () => void;
}) {
  const cls = "flex gap-3 rounded-md px-3 py-2.5 text-sm hover:bg-elevated";
  if (n.to.kind === "discussion")
    return (
      <Link to="/discussion/$id" params={{ id: n.to.id }} className={cls} onClick={onClick}>
        {children}
      </Link>
    );
  if (n.to.kind === "stock")
    return (
      <Link
        to="/stock/$symbol"
        params={{ symbol: n.to.id }}
        search={{ tab: undefined }}
        className={cls}
        onClick={onClick}
      >
        {children}
      </Link>
    );
  if (n.to.kind === "profile")
    return (
      <Link
        to="/profile/$username"
        params={{ username: n.to.id }}
        className={cls}
        onClick={onClick}
      >
        {children}
      </Link>
    );
  return (
    <Link to="/community/$slug" params={{ slug: n.to.id }} className={cls} onClick={onClick}>
      {children}
    </Link>
  );
}

export function NotificationPanel() {
  const { state, markNotificationsRead, hydrated, notifications: list } = useKaasu();
  const unread = hydrated ? list.filter((n) => !state.readNotifications.includes(n.id)).length : 0;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="subtle"
          size="icon"
          aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
          className="relative"
        >
          <Bell className="size-5" />
          {unread > 0 && (
            <span className="num absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
              {unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[22rem] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div>
            <div className="font-display font-semibold">Notifications</div>
            <div className="text-[11px] text-muted-foreground">
              Replies, votes, follows and moderator notices
            </div>
          </div>
          <Button
            variant="link"
            size="xs"
            onClick={() => markNotificationsRead(list.map((n) => n.id))}
            disabled={!unread}
          >
            Mark all read
          </Button>
        </div>
        <div className="max-h-96 overflow-y-auto p-1.5">
          {list.length === 0 && (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">
              No notifications yet. Replies, votes and follows will show up here.
            </p>
          )}
          {list.map((n) => {
            const Icon = ICON[n.kind];
            const isUnread = !state.readNotifications.includes(n.id);
            return (
              <NotificationLink key={n.id} n={n} onClick={() => markNotificationsRead([n.id])}>
                <span
                  className={cn(
                    "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full",
                    isUnread ? "bg-primary/15 text-primary" : "bg-elevated text-muted-foreground",
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <span className="flex-1">
                  <span
                    className={cn(
                      "block leading-snug",
                      isUnread ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {n.text}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{timeAgo(n.createdAt)}</span>
                </span>
                {isUnread && <span className="mt-2 size-2 rounded-full bg-primary" />}
              </NotificationLink>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
