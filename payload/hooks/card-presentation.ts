import { APIError, type CollectionBeforeOperationHook, type CollectionBeforeValidateHook, type CollectionAfterReadHook } from "payload";
import { cardPresentationTransition, cardPresentationForMedia } from "../../lib/card-presentation";
import { publicMediaSignal } from "../../lib/search/media";
import { isEditorialRole, roleOf, type UserWithRole } from "../roles";

const cardPatchIntent = Symbol("route-card-patch-intent");
type CardPatchIntent = { cover: boolean; cardPresentation: boolean };

/** Payload fills missing fields from the original document before collection
 * beforeValidate. Capture the caller's actual keys before that merge. */
export const captureCardPresentationWrite: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  const data = "data" in args && args.data && typeof args.data === "object" ? args.data : undefined;
  if ((operation === "create" || operation === "update") && data) {
    Reflect.set(req.context, cardPatchIntent, {
      cover: Object.hasOwn(data, "cover"),
      cardPresentation: Object.hasOwn(data, "cardPresentation"),
    } satisfies CardPatchIntent);
  } else {
    Reflect.deleteProperty(req.context, cardPatchIntent);
  }
  return args;
};

/** The card is bound to the exact selected upload; changing the underlying
 * image does not carry a crop across automatically. No other fields change.
 * Version restoration without a captured ordinary patch validates supplied
 * fields as a complete candidate. */
export const cardPresentationBeforeValidate: CollectionBeforeValidateHook = ({ data, originalDoc, req }) => {
  if (!data) return data;
  const intent: CardPatchIntent | undefined = req?.context ? Reflect.get(req.context, cardPatchIntent) : undefined;
  const patch = intent ? {
    ...(intent.cover ? { cover: data.cover } : {}),
    ...(intent.cardPresentation ? { cardPresentation: data.cardPresentation } : {}),
  } : data;
  const transition = cardPresentationTransition(originalDoc, patch);
  if (transition.kind === "reject") throw new APIError("Кадр карточки должен соответствовать выбранной обложке.", 400);
  if (transition.kind === "clear") return { ...data, cardPresentation: null };
  if (transition.kind === "set") return { ...data, cardPresentation: transition.value };
  return data;
};

/** Public reads never receive a crop bound to hidden or unpopulated media.
 * Trusted staff/local API retains the native record for editing and versions. */
export const redactPrivateCardPresentation: CollectionAfterReadHook = ({ doc, req, overrideAccess }) => {
  if (isEditorialRole(roleOf(req.user as UserWithRole | null)) || (overrideAccess === true && req.payloadAPI === "local")) return doc;
  if (!Object.hasOwn(doc, "cardPresentation")) return doc;
  const media = publicMediaSignal(doc.cover);
  const frame = media ? cardPresentationForMedia(doc.cardPresentation, media.id) : undefined;
  return { ...doc, cardPresentation: frame ?? null };
};
