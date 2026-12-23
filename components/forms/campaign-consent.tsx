"use client";
import { useEffect, useState } from "react";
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
  return present ? <label className="flex min-h-11 items-center gap-3 text-sm">
    <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
    Добавить к заявке источник перехода, чтобы помочь оценить рекламу (необязательно)
  </label> : null;
}
