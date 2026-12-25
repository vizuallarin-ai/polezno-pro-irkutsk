import { APIError, type CheckboxField, type CollectionBeforeChangeHook, type CollectionBeforeOperationHook, type RequestContext } from "payload";
export const recommendedField: CheckboxField = {
  name: "recommended",
  type: "checkbox",
  label: "Рекомендуем",
  defaultValue: false,
  admin: {
    position: "sidebar",
    description: "Ручная редакционная отметка на карточке сайта. Не влияет на порядок или публикацию.",
  },
};
/** Content history must not move a card back to a historical position. */
export const preserveCatalogOrderOnRestore: CollectionBeforeChangeHook = ({context, data, originalDoc}) => {
  if (context.isRestoringVersion !== true) return data;
  if (typeof originalDoc?._order !== "string" || !originalDoc._order) {
    throw new APIError("Не удалось сохранить текущий порядок карточки", 409);
  }
  return {...data, _order: originalDoc._order};
};

const editorialOnly = Symbol("catalog-editorial-only");
export const captureCatalogEditorialWrite: CollectionBeforeOperationHook = ({args, operation, req}) => {
  const data = "data" in args && args.data && typeof args.data === "object" ? args.data : undefined;
  const keys = data ? Object.keys(data) : [];
  Reflect.set(req.context, editorialOnly, operation === "update" && keys.length > 0 && keys.every(key => key === "_order" || key === "recommended"));
  return args;
};
export function isCatalogEditorialWrite(context: RequestContext): boolean {
  return Reflect.get(context, editorialOnly) === true && context.isRestoringVersion !== true;
}
