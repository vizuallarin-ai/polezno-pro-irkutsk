"use client";
import { useEffect, useId, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { hasAnalyticsConsent } from "@/lib/analytics-events";
import { campaignForVisit, CAMPAIGN_CHANGE, type Campaign } from "@/lib/lead-campaign";
function available(): Campaign {
  try { return campaignForVisit(window.sessionStorage, hasAnalyticsConsent()); }
  catch { return {}; }
}
export function campaignForLead(checked: boolean) {
  const campaign = checked ? available() : {};
  return Object.keys(campaign).length ? { campaignConsent: true, ...campaign } : {};
}
export function CampaignConsent({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  const id = useId();
  const [present, setPresent] = useState(false);
  useEffect(() => {
    const update = () => {
      const yes = Object.keys(available()).length > 0;
      setPresent(yes);
      if (!yes) onChange(false);
    };
    update(); window.addEventListener(CAMPAIGN_CHANGE, update); window.addEventListener("storage", update);
    return () => { window.removeEventListener(CAMPAIGN_CHANGE, update); window.removeEventListener("storage", update); };
  }, [onChange]);
  return present ? <div className="flex items-start gap-3 text-sm">
    <Checkbox id={id} className="mt-2 size-6 rounded-[var(--sh-radius-control-a)] border-muted-foreground" checked={checked} onCheckedChange={v => onChange(v === true)} />
    <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center">
      Добавить к заявке источник перехода, чтобы помочь оценить рекламу (необязательно)
    </label>
  </div> : null;
}
