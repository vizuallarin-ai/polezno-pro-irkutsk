/** Safely expose an object's own fields as unknown values for legacy CMS adapters. */
export function toUnknownRecord(value: object): Record<string, unknown> {
  const record: Record<string, unknown> = {};
  for (const [key, fieldValue] of Object.entries(value)) {
    record[key] = fieldValue;
  }
  return record;
}
