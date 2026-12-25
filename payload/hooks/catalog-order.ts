import { generateKeyBetween } from "payload/shared";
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
  if (data && Object.hasOwn(data, "_order") && (operation === "update" || operation === "create")) {
    const key = (data as Record<string, unknown>)._order;
    if (!(operation === "create" && key == null)) {
      if (!isValidCatalogOrderKey(key)) throw new APIError("Некорректный порядок карточки", 400);
    }
  }
  Reflect.set(req.context, editorialOnly, operation === "update" && keys.length > 0 && keys.every(key => key === "_order" || key === "recommended"));
  return args;
};
export function isCatalogEditorialWrite(context: RequestContext): boolean {
  return Reflect.get(context, editorialOnly) === true && context.isRestoringVersion !== true;
}


/** Payload 3.94.2 uses BASE_36_DIGITS, including numeric integer heads (9z before a0). */
export function isValidCatalogOrderKey(key: unknown): key is string {
  if (typeof key !== "string" || key.length > 256 || !/^[0-9a-z]+$/.test(key)) return false;
  try { return generateKeyBetween(key, null) > key; }
  catch { return false; }
}
