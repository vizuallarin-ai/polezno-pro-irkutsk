import { publicMediaCreditUrl } from "@/lib/public-media-credit";

type Row = Record<string, unknown>;
const supportedRights = new Set(["own_photo", "user_permission", "public_domain", "licensed"]);
const text = (value: unknown) => typeof value === "string" && Boolean(value.trim());

function mediaId(value: unknown): string | undefined {
  const id = value && typeof value === "object" && "id" in value ? value.id : value;
  if (typeof id === "number" && Number.isSafeInteger(id) && id > 0) return String(id);
  if (typeof id === "string" && /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id))) return id;
  return undefined;
}

/** A photo with a different Media identity must be saved as a draft and then
 * separately reviewed. Full-form submissions can echo checked old fields;
 * neither an inherited permission checkbox nor echoed attribution is consent
 * for the new file. Unrelated edits and unchanged relation representations
 * must not touch previously published text, dates, rights or moderation. */
export function preparePhotoReplacement<T extends Row>(data: T, previous: Row | null | undefined, operation: string): T {
  if (operation !== "update" || !Object.hasOwn(data, "image")) return data;
  if (!previous) throw new Error("Не удалось подтвердить предыдущую фотографию; повторите сохранение.");
  const oldId = mediaId(previous.image), nextId = mediaId(data.image);
  if (oldId && oldId === nextId) return data;
  if (!nextId) throw new Error("Выберите новое изображение из медиатеки.");
  const nextStatus = data.status ?? previous.status;
  if (nextStatus !== "draft") throw new Error("Замена фотографии требует проверки прав. Сохраните запись с новым фото как черновик, затем заполните авторство и права и опубликуйте отдельно.");
  return { ...data, status:"draft", moderationStatus:"needs_review", permissionConfirmed:false,
    rightsType:"unknown", authorName:null, sourceName:null, sourceUrl:null, licenseText:null,
    imageAlt:null, reviewedAt:null, reviewedBy:null };
}

/** After a replacement is saved with reset rights, a second explicit
 * publishing operation must review the new file. Merge only for this check,
 * never rewrite existing records or unrelated historical edits. */
export function assertReviewedReplacementPublication(data: Row, previous: Row | undefined, operation: string): void {
  if (operation !== "update" || previous?.status !== "draft" || previous.rightsType !== "unknown" || data.status !== "published") return;
  const candidate = {...previous,...data};
  if (!supportedRights.has(String(candidate.rightsType)) || candidate.permissionConfirmed !== true || candidate.moderationStatus !== "approved") {
    throw new Error("Укажите основание использования новой фотографии, подтвердите права и одобрите модерацию.");
  }
  if (candidate.rightsType === "licensed" && (!text(candidate.licenseText) || !publicMediaCreditUrl(candidate.sourceUrl))) {
    throw new Error("Для лицензированной фотографии укажите лицензию и публичную HTTPS-ссылку на оригинальный источник.");
  }
}

/** A public/admin API request must create a new media record when uploading
 * another file. This runs before Payload generates/replaces any stored files.
 * Existing privileged Local API repair/import flows retain their existing gate.
 * Metadata and crop adjustments with no uploaded file remain available. */
export function assertNewMediaUploadIdentity(operation: string, overrideAccess: boolean | undefined, file: unknown): void {
  if (operation === "update" && overrideAccess !== true && file != null) {
    throw new Error("Нельзя заменять файл внутри существующей записи медиатеки. Загрузите новый файл отдельной записью, затем выберите его в нужном материале.");
  }
}
