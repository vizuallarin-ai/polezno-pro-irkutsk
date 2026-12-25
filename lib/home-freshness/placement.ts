import { parseEventInstant } from "@/lib/events/calendar";
export type PlacementMode = "auto" | "hidden" | "pinned";
export type FreshnessPlacement = {
  mode?: PlacementMode | null; announcementAt?: string | null; pinOrder?: number | null; pinUntil?: string | null;
  revision?: number | null; changedAt?: string | null; changedBy?: number | null;
};
export type PlacementDecision = { hidden: boolean; announcementAt?: string; pinOrder?: number };
const validDate = (value: unknown) => { const parsed=parseEventInstant(value); return parsed?new Date(parsed.ms).toISOString():undefined; };
export function placementDecision(raw: FreshnessPlacement | null | undefined, now: Date): PlacementDecision {
  if (!raw) return { hidden: false };
  if (raw.mode != null && !["auto","hidden","pinned"].includes(raw.mode)) return { hidden: true };
  const announcement = validDate(raw.announcementAt);
  const announcementAt = announcement && parseEventInstant(announcement)!.ms <= now.getTime() ? announcement : undefined;
  const until = validDate(raw.pinUntil);
  return { hidden: raw.mode === "hidden", announcementAt,
    pinOrder: raw.mode === "pinned" && until && parseEventInstant(until)!.ms > now.getTime() &&
      Number.isInteger(raw.pinOrder) && raw.pinOrder! >= 1 && raw.pinOrder! <= 2 ? raw.pinOrder! : undefined };
}
export function normalizePlacement(input: FreshnessPlacement | null | undefined): Required<FreshnessPlacement> {
  const mode = input?.mode ?? "auto";
  if (!["auto","hidden","pinned"].includes(mode)) throw Error("Неверный режим размещения");
  for (const value of [input?.announcementAt,input?.pinUntil]) if (value != null && value !== "" && !validDate(value)) throw Error("Некорректная дата размещения");
  if (mode === "pinned" && (!Number.isInteger(input?.pinOrder) || input!.pinOrder! < 1 || input!.pinOrder! > 2 || !validDate(input?.pinUntil))) throw Error("Укажите порядок 1–2 и дату окончания закрепления");
  return { mode, announcementAt: validDate(input?.announcementAt) ?? null, pinOrder: mode === "pinned" ? input!.pinOrder! : null,
    pinUntil: mode === "pinned" ? validDate(input!.pinUntil)! : null, revision: input?.revision ?? 0, changedAt: input?.changedAt ?? null, changedBy: input?.changedBy ?? null };
}
const comparable = (value: Required<FreshnessPlacement>) => JSON.stringify([value.mode,value.announcementAt,value.pinOrder,value.pinUntil]);
export function updatePlacement(previous: FreshnessPlacement | null | undefined, incoming: FreshnessPlacement | null | undefined,
  actor: number | undefined, now: Date): Required<FreshnessPlacement> {
  const old = normalizePlacement(previous);
  if (incoming === undefined) return old;
  const next = normalizePlacement({ ...old, ...(incoming ?? {}) });
  if (comparable(old) === comparable(next)) return old;
  if (!Number.isSafeInteger(actor) || actor! <= 0) throw Error("Изменение размещения доступно редактору");
  if ((incoming?.revision ?? 0) !== old.revision) throw Error("Размещение изменилось. Обновите запись.");
  if (next.mode === "pinned" && parseEventInstant(next.pinUntil)!.ms <= now.getTime()) throw Error("Срок закрепления должен быть в будущем");
  return { ...next, revision: old.revision! + 1, changedAt: now.toISOString(), changedBy: actor! };
}
/** No historical backfill; only first observed genuine publication after this capability exists. */
export function routeFirstPublication(previousStatus: unknown, previousDate: unknown, status: unknown, isCreate: boolean, now: Date): string | null {
  if (validDate(previousDate)) return previousDate as string;
  return status === "published" && (isCreate || previousStatus === "draft") ? now.toISOString() : null;
}