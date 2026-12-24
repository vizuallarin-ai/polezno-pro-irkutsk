/** Escape untrusted strings before interpolating into HTML email bodies. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Automatic customer review email is deliberately retired until a purpose-specific
// consent and idempotent delivery workflow has been agreed and implemented.
// This module retains only the independent, privacy-minimized owner lead alert.
export {
  sendLeadNotification,
  notifySavedLead,
} from "@/lib/lead-notification";