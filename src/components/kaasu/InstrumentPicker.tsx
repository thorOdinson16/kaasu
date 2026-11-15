import { Check, Plus, X } from "lucide-react";
import { useState } from "react";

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
import { companies, companyBySymbol } from "@/data/companies";
import { instrumentById, instruments } from "@/data/instruments";

export function InstrumentPicker({
  companies: selectedCompanies,
  instruments: selectedInstruments,
  onChange,
}: {
  companies: string[];
  instruments: string[];
  onChange: (next: { companies: string[]; instruments: string[] }) => void;
}) {
  const [open, setOpen] = useState(false);
  const toggleC = (s: string) =>
    onChange({
      companies: selectedCompanies.includes(s)
        ? selectedCompanies.filter((x) => x !== s)
        : [...selectedCompanies, s],
      instruments: selectedInstruments,
    });
  const toggleI = (s: string) =>
    onChange({
      companies: selectedCompanies,
      instruments: selectedInstruments.includes(s)
        ? selectedInstruments.filter((x) => x !== s)
        : [...selectedInstruments, s],
    });

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {selectedCompanies.map((s) => (
        <span
          key={s}
          className="num inline-flex items-center gap-1 rounded bg-primary/10 px-2 py-1 text-xs text-primary"
        >
          {companyBySymbol(s)?.symbol ?? s}
          <button type="button" aria-label={`Remove ${s}`} onClick={() => toggleC(s)}>
            <X className="size-3" />
          </button>
        </span>
      ))}
      {selectedInstruments.map((s) => (
        <span
          key={s}
          className="num inline-flex items-center gap-1 rounded bg-info/10 px-2 py-1 text-xs text-info"
        >
          {instrumentById(s)?.symbol ?? s}
          <button type="button" aria-label={`Remove ${s}`} onClick={() => toggleI(s)}>
            <X className="size-3" />
          </button>
        </span>
      ))}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="soft" size="xs">
            <Plus /> Add company or market
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-0" align="start">
          <Command>
            <CommandInput placeholder="Search companies, indices, commodities…" />
            <CommandList>
              <CommandEmpty>Nothing found.</CommandEmpty>
              <CommandGroup heading="Companies">
                {companies.map((c) => (
                  <CommandItem
                    key={c.symbol}
                    value={`${c.symbol} ${c.name}`}
                    onSelect={() => toggleC(c.symbol)}
                  >
                    <Check
                      className={selectedCompanies.includes(c.symbol) ? "opacity-100" : "opacity-0"}
                    />
                    <span className="num">{c.symbol}</span>
                    <span className="truncate text-muted-foreground">{c.name}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup heading="Markets">
                {instruments.map((i) => (
                  <CommandItem
                    key={i.id}
                    value={`${i.symbol} ${i.name}`}
                    onSelect={() => toggleI(i.id)}
                  >
                    <Check
                      className={selectedInstruments.includes(i.id) ? "opacity-100" : "opacity-0"}
                    />
                    <span className="num">{i.symbol}</span>
                    <span className="truncate text-muted-foreground">{i.name}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
