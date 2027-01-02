"use client";

import { ShieldCheck } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";

export function CheckButton({
  action,
  labels,
}: {
  action: () => Promise<boolean>;
  labels: { check: string; checking: string; failed: string };
}) {
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        size="sm"
        data-testid="integrity-check"
        loading={pending}
        loadingLabel={labels.checking}
        onClick={() =>
          start(async () => {
            setFailed(!(await action()));
          })
        }
      >
        <ShieldCheck size={16} strokeWidth={1.5} aria-hidden="true" />
        {labels.check}
      </Button>
      {failed ? (
        <p role="alert" className="text-[12px] text-peach">
          {labels.failed}
        </p>
      ) : null}
    </div>
  );
}
