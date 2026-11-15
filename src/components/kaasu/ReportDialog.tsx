import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useKaasu } from "@/lib/store";

const REASONS = [
  "Undisclosed financial interest or paid promotion",
  "Buy/sell call or guaranteed-return claim",
  "Misleading or fabricated information",
  "Harassment or personal attack",
  "Spam or scam link",
  "Other guideline violation",
];

export function ReportDialog({
  targetId,
  open,
  onOpenChange,
}: {
  targetId: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const { report } = useKaasu();
  const [reason, setReason] = useState<string>(REASONS[0] ?? "");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report this content</DialogTitle>
          <DialogDescription>
            Reports help moderators keep discussions honest. In this prototype the report is stored
            on your device only — no moderation team receives it yet.
          </DialogDescription>
        </DialogHeader>
        <RadioGroup value={reason} onValueChange={setReason} className="gap-2">
          {REASONS.map((r) => (
            <Label
              key={r}
              className="flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 font-normal hover:bg-elevated/50"
            >
              <RadioGroupItem value={r} />
              {r}
            </Label>
          ))}
        </RadioGroup>
        <DialogFooter>
          <Button variant="subtle" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              report(targetId, reason);
              onOpenChange(false);
              toast.success("Report saved on this device", {
                description: "Simulated — moderation workflows aren't connected in the prototype.",
              });
            }}
          >
            Submit report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
