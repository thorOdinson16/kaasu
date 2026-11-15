import { AtSign, Bold, DollarSign, Italic, Link2, List, Quote } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { companies } from "@/data/companies";
import { users } from "@/data/users";
import { cn } from "@/lib/utils";

type Fmt = "bold" | "italic" | "quote" | "list" | "link";

export function MarkdownEditor({
  value,
  onChange,
  placeholder,
  rows = 4,
  id,
  className,
  autoFocus,
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string | undefined;
  rows?: number | undefined;
  id?: string | undefined;
  className?: string | undefined;
  autoFocus?: boolean | undefined;
  ariaLabel?: string | undefined;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [mentionOpen, setMentionOpen] = useState(false);
  const [tagOpen, setTagOpen] = useState(false);

  const insert = (before: string, after = "", placeholderText = "") => {
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || placeholderText;
    const next = value.slice(0, start) + before + selected + after + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el?.focus();
      const pos = start + before.length + selected.length + after.length;
      el?.setSelectionRange(pos, pos);
    });
  };

  const fmt = (f: Fmt) => {
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const lineStart = value.lastIndexOf("\n", start - 1) + 1;
    if (f === "bold") return insert("**", "**", "bold text");
    if (f === "italic") return insert("*", "*", "italic text");
    if (f === "link") return insert("", "", "https://");
    const prefix = f === "quote" ? "> " : "- ";
    onChange(value.slice(0, lineStart) + prefix + value.slice(lineStart));
    requestAnimationFrame(() => el?.focus());
  };

  const tools: { f: Fmt; icon: typeof Bold; label: string }[] = [
    { f: "bold", icon: Bold, label: "Bold" },
    { f: "italic", icon: Italic, label: "Italic" },
    { f: "quote", icon: Quote, label: "Quote" },
    { f: "list", icon: List, label: "Bulleted list" },
    { f: "link", icon: Link2, label: "Insert link" },
  ];

  return (
    <div
      className={cn("rounded-md border bg-surface/60 focus-within:border-primary/60", className)}
    >
      <div className="flex flex-wrap items-center gap-0.5 border-b px-1.5 py-1">
        {tools.map(({ f, icon: Icon, label }) => (
          <Tooltip key={f}>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="subtle"
                size="icon-sm"
                className="size-7"
                aria-label={label}
                onClick={() => fmt(f)}
              >
                <Icon />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
        ))}
        <span className="mx-1 h-4 w-px bg-border" />
        <Popover open={mentionOpen} onOpenChange={setMentionOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="subtle" size="xs" aria-label="Mention a user">
              <AtSign /> Mention
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-60 p-0" align="start">
            <Command>
              <CommandInput placeholder="Find a contributor…" />
              <CommandList>
                <CommandEmpty>No contributors found.</CommandEmpty>
                <CommandGroup>
                  {users.map((u) => (
                    <CommandItem
                      key={u.username}
                      value={u.username}
                      onSelect={() => {
                        insert(`@${u.username} `);
                        setMentionOpen(false);
                      }}
                    >
                      @{u.username}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        <Popover open={tagOpen} onOpenChange={setTagOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="subtle" size="xs" aria-label="Tag a company">
              <DollarSign /> Company
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-0" align="start">
            <Command>
              <CommandInput placeholder="Find a company…" />
              <CommandList>
                <CommandEmpty>No companies found.</CommandEmpty>
                <CommandGroup>
                  {companies.map((c) => (
                    <CommandItem
                      key={c.symbol}
                      value={`${c.symbol} ${c.name}`}
                      onSelect={() => {
                        insert(`$${c.symbol} `);
                        setTagOpen(false);
                      }}
                    >
                      <span className="num text-primary">${c.symbol}</span>
                      <span className="truncate text-muted-foreground">{c.name}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>
      <Textarea
        ref={ref}
        id={id}
        aria-label={ariaLabel}
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className="resize-y border-0 bg-transparent shadow-none focus-visible:ring-0"
      />
    </div>
  );
}
