import { APIError, type CollectionBeforeValidateHook } from "payload";
import { cardPresentationTransition } from "../../lib/card-presentation";

/** The card is bound to the exact selected upload; changing the underlying
 * image does not carry a crop across automatically. No other fields change. */
export const cardPresentationBeforeValidate: CollectionBeforeValidateHook = ({ data, originalDoc }) => {
  if (!data) return data;
  const transition = cardPresentationTransition(originalDoc, data);
  if (transition.kind === "reject") throw new APIError("Кадр карточки должен соответствовать выбранной обложке.", 400);
  if (transition.kind === "clear") return { ...data, cardPresentation: null };
  if (transition.kind === "set") return { ...data, cardPresentation: transition.value };
  return data;
};
