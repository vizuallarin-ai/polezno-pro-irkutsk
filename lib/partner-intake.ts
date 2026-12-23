/** Suggested passport collaborations. A suggestion is not an entitlement or a CRM status. */
export const PARTNER_INTAKE_OPTIONS = [
  { value: "stamp_point", label: "Предложить точку для штампа" },
  { value: "visitor_offer", label: "Предложить услугу или условие для гостей" },
  { value: "referral", label: "Рассказывать о паспорте своим гостям" },
  { value: "other", label: "Предложить другой формат" },
] as const;

/** Keep the approved CRM schema. Only add an explicit, allowlisted choice to the
 * existing private proposal text, never to marketing attribution or analytics. */
export function partnerIntakeMessage(taskType: string, choice: string, message: string): string {
  if (taskType !== "partner_program") return message;
  const option = PARTNER_INTAKE_OPTIONS.find((item) => item.value === choice);
  return option ? `Вид партнёрства: ${option.label}.\n${message}` : message;
}
