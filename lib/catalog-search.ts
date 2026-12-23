import type {ExperienceItem} from "./data/experiences";

export type DurationBucket = "short" | "long";
const normalize = (s:string) => s.toLocaleLowerCase("ru").replace(/ё/g,"е").replace(/\s+/gu," ").trim();
const minutesOf = (s:string): number | undefined => {
  const part = s.trim().match(/^(?:(\d+(?:[,.]\d+)?)\s*(?:ч(?:ас(?:а|ов)?)?\.?))?\s*(?:(\d+)\s*(?:мин(?:ут(?:а|ы)?)?\.?))?$/iu);
  if (!part || !part[1] && !part[2]) return;
  return Number((part[1] ?? "0").replace(",",".")) * 60 + Number(part[2] ?? "0");
};
export function durationBucket(item: Pick<ExperienceItem,"duration"|"durationLabel">): DurationBucket | undefined {
  const bucket = (minutes:number) => minutes<=120 ? "short" : "long";
  if (typeof item.duration === "number" && item.duration > 0) return bucket(item.duration);
  const label = normalize(item.durationLabel || "");
  if (!label || /вариант|или|сверк|уточн/u.test(label)) return;
  // Only fully understood CMS expressions qualify; never guess across the two-hour boundary.
  const plus = label.split(/\s*\+\s*/u);
  if (plus.length > 1) {
    const parts = plus.map(chunk=>minutesOf(chunk.replace(/^(?:экскурсия|мастер-класс|прогулка)\s+/u,"")));
    if (parts.some(value=>value == null)) return;
    return bucket(parts.reduce<number>((total,part)=>total+(part ?? 0),0));
  }
  const range = label.split(/\s+[-–]\s+/u).map(minutesOf);
  if (range.some(value=>value == null)) return;
  const buckets = range.map(value=>bucket(value!));
  return buckets.every(value=>value===buckets[0]) ? buckets[0] : undefined;
}
export function catalogMatch(item: Pick<ExperienceItem,"title"|"description"|"duration"|"durationLabel">, query:string, time:string):boolean {
  // Every term must appear, but visitors need not type the exact CMS word order or punctuation.
  const words = (value:string) => normalize(value).match(/[\p{L}\p{N}]+/gu) ?? [];
  const text = words(item.title + " " + item.description);
  const terms = words(query);
  return terms.every(term => text.some(word => term.length >= 3 ? word.includes(term) : word.startsWith(term)))
    && (time!=="short" && time!=="long" || durationBucket(item)===time);
}
