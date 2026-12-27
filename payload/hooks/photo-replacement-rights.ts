import { APIError } from "payload";
import { publicMediaCreditUrl } from "@/lib/public-media-credit";

type Row = Record<string, unknown>;
const supportedRights = new Set(["own_photo", "user_permission", "public_domain", "licensed"]);
const text = (value: unknown) => typeof value === "string" && Boolean(value.trim());
const rightsFields = ["rightsType", "permissionConfirmed", "moderationStatus", "authorName", "sourceName", "sourceUrl", "licenseText"] as const;
const absentText=(value:unknown)=>value==null||(typeof value==="string"&&!value.trim());
const sameRightsValue=(field:typeof rightsFields[number],a:unknown,b:unknown)=>a===b||(["authorName","sourceName","sourceUrl","licenseText"].includes(field)&&absentText(a)&&absentText(b));
// consentVersion alone is a default on all Photos records; it is not evidence
// of a user submission. Keep a submission-origin marker even if private
// contact information is legitimately erased later.
function hasSubmissionOrigin(row: Row): boolean {
  return row.photoType === "user_submitted" || ["submittedByName", "submittedByContact", "submittedByEmail", "submittedAt", "consentText"].some(key => text(row[key]));
}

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
  if (operation !== "update") return data;
  const hasImage = Object.hasOwn(data, "image") && data.image !== undefined;
  if (!previous) {
    if (hasImage) throw new APIError("Не удалось подтвердить предыдущую фотографию; повторите сохранение.", 400);
    return data;
  }
  const candidate = {...previous,...data};
  const submitted = hasSubmissionOrigin(previous) || hasSubmissionOrigin(candidate);
  if (hasSubmissionOrigin(previous) && !hasSubmissionOrigin(candidate)) {
    throw new APIError("Сохраните признак пользовательской фотографии. Личные контактные данные можно удалить, не меняя происхождение снимка.", 400);
  }
  if (!hasImage) return data;
  const oldId = mediaId(previous.image), nextId = mediaId(data.image);
  if (oldId && oldId === nextId) return data;
  // Submission consent is tied to the original uploaded image. A separate
  // submission with fresh consent is required; retain the old record unchanged.
  if (submitted) throw new APIError("Нельзя заменять файл пользовательской фотографии: согласие относится к исходному снимку. Создайте новую заявку с новым согласием.", 400);
  if (!nextId) throw new APIError("Выберите новое изображение из медиатеки.", 400);
  const nextStatus = data.status ?? previous.status;
  if (nextStatus !== "draft") throw new APIError("Замена фотографии требует проверки прав. Сохраните запись с новым фото как черновик, затем заполните авторство и права и опубликуйте отдельно.", 400);
  return { ...data, status:"draft", moderationStatus:"needs_review", permissionConfirmed:false,
    rightsType:"unknown", authorName:null, sourceName:null, sourceUrl:null, licenseText:null,
    imageAlt:null, reviewedAt:null, reviewedBy:null };
}

/** Validate the final state on every nonpublic -> published update and on
 * changes to published rights. A draft can be saved many times; admission
 * cannot depend on the immediately preceding rightsType. Unrelated published
 * metadata edits do not newly assert a right or rewrite legacy evidence. */
export function assertReviewedReplacementPublication(data: Row, previous: Row | undefined, operation: string): void {
  if (operation === "create") {
    if (data.status === "published" && data.rightsType === "licensed") assertLicensedPhotoEvidence(data);
    return;
  }
  if (operation !== "update") return;
  if (!previous) {
    if (data.status === "published" || rightsFields.some(field=>Object.hasOwn(data,field))) throw new APIError("Не удалось подтвердить предыдущую запись и её права; повторите сохранение.", 400);
    return;
  }
  const candidate = {...previous,...data};
  if (candidate.status !== "published") return;
  if (previous.status === "published" && rightsFields.every(field => sameRightsValue(field,candidate[field],previous[field]))) return;
  if (!supportedRights.has(String(candidate.rightsType)) || candidate.permissionConfirmed !== true || candidate.moderationStatus !== "approved") {
    throw new APIError("Укажите основание использования новой фотографии, подтвердите права и одобрите модерацию.", 400);
  }
  if (candidate.rightsType === "licensed") assertLicensedPhotoEvidence(candidate);
}

/** Project eligibility for licensed photographs requires named attribution and
 * actual source/terms. CC attribution is conditional on information supplied
 * by the licensor; do not invent an author when omitted. Such an exceptional
 * case stays under review until a separately documented basis is supported. */
function assertLicensedPhotoEvidence(candidate:Row):void {
  if (!text(candidate.authorName) || !text(candidate.licenseText) || !publicMediaCreditUrl(candidate.sourceUrl)) {
    throw new APIError("Для лицензированной фотографии укажите действительное имя автора или указанного правообладателя, лицензию и публичную HTTPS-ссылку на оригинальный источник. Если автор не указан, оставьте материал на проверке: не придумывайте авторство.", 400);
  }
}

/** A routine save must not backfill a missing historical publication date or
 * reset an existing one. Review/publication timestamps are established only
 * on genuine transitions (including a first create). */
export function stampPhotoTransitions<T extends Row>(data:T,previous:Row|undefined,operation:string,now:Date,firstPublicationProven=false):T {
  if (operation === "update" && !previous && Object.hasOwn(data,"publishedAt")) throw new APIError("Не удалось подтвердить предыдущую дату публикации; повторите сохранение.", 400);
  if (operation!=="create" && (operation!=="update"||!previous))return data;
  const effective = operation === "update" && previous ? {...previous,...data} : data;
  const patch:Row = {};
  if(effective.moderationStatus === "approved" && !effective.reviewedAt && (operation === "create" || previous?.moderationStatus !== "approved")) patch.reviewedAt=now.toISOString();
  // The publication date is server-owned for ALL callers, including Local API
  // with overrideAccess. No generic historical-import exemption is needed by
  // existing real importers. Existing stored dates (including absence) win.
  const stored=operation === "update" ? previous?.publishedAt : undefined;
  const first=effective.status === "published" && (operation === "create" || (previous?.status!=="published" && absentText(stored) && firstPublicationProven));
  if(first)patch.publishedAt=now.toISOString();
  else if(Object.hasOwn(data,"publishedAt") && data.publishedAt!==stored)patch.publishedAt=stored??null;
  return Object.keys(patch).length ? {...data,...patch} : data;
}

/** A public/admin API request must create a new media record when uploading
 * another file. This runs before Payload generates/replaces any stored files.
 * Privileged repair is not a blanket override: require separately verified
 * restoration of the exact approved missing asset. Metadata and crop changes
 * with no uploaded file remain available. */
export function assertNewMediaUploadIdentity(operation: string, overrideAccess: boolean | undefined, file: unknown, verifiedRestore = false): void {
  if (operation === "update" && file != null && !(overrideAccess === true && verifiedRestore)) {
    throw new APIError("Нельзя заменять файл внутри существующей записи медиатеки. Загрузите новый файл отдельной записью, затем выберите его в нужном материале.", 409);
  }
}
