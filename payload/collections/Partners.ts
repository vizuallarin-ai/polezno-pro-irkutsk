import type { CollectionConfig } from "payload";
import { adminPanelAccess, contentCrud, canHardDelete, staffOnlyRead } from "../access";
import { ADMIN_GROUP } from "../admin-groups";
import { CONTENT_STATUS_OPTIONS } from "../constants";
import { CONTENT_VERSIONS } from "../versioning";

/** Existing partner collection, kept private until the passport is launched. */
export const Partners: CollectionConfig = {
  slug: "partners",
  labels: { singular: "Партнёр паспорта", plural: "Партнёры паспорта" },
  admin: {
    useAsTitle: "name", group: ADMIN_GROUP.COMMERCIAL,
    defaultColumns: ["name", "category", "status", "updatedAt"],
    description: "Закрытый реестр для предпросмотра. Добавляйте только согласованные сведения.",
    preview: () => `${process.env.NEXT_PUBLIC_SERVER_URL}/passport-preview#partners`,
  },
  access: { admin: adminPanelAccess, read: staffOnlyRead, create: contentCrud, update: contentCrud, delete: canHardDelete },
  versions: CONTENT_VERSIONS,
  fields: [
    { name: "name", type: "text", label: "Название", required: true },
    { name: "logo", type: "upload", relationTo: "media", label: "Логотип" },
    { name: "url", type: "text", label: "Сайт или контакт" },
    { name: "order", type: "number", label: "Порядок", defaultValue: 0, admin: { position: "sidebar" } },
    { name: "status", type: "select", label: "Статус", required: true, defaultValue: "draft", options: [...CONTENT_STATUS_OPTIONS], admin: { position: "sidebar" } },
    { name: "category", type: "relationship", relationTo: "passport-categories", label: "Категория" },
    { name: "description", type: "textarea", label: "Краткое описание" },
    { name: "address", type: "text", label: "Адрес" },
    { type: "row", fields: [
      { name: "adult", type: "checkbox", label: "Взрослый паспорт", defaultValue: false },
      { name: "child", type: "checkbox", label: "Детский паспорт", defaultValue: false },
    ] },
    { name: "stampConditions", type: "textarea", label: "Как получить физический штамп" },
    { name: "benefits", type: "textarea", label: "Дополнительные преимущества", admin: { description: "Необязательно; только согласованные условия." } },
    { name: "benefitConditions", type: "textarea", label: "Условия получения преимуществ" },
  ],
};
