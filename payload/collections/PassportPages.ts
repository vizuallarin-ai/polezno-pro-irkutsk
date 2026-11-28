import type { CollectionConfig } from "payload";
import { adminPanelAccess, canHardDelete, contentCrud, staffOnlyRead } from "../access";
import { ADMIN_GROUP } from "../admin-groups";
import { CONTENT_STATUS_OPTIONS } from "../constants";
import { CONTENT_VERSIONS } from "../versioning";

export const PassportPages: CollectionConfig = {
  slug: "passport-pages",
  labels: { singular: "Страница паспорта", plural: "Страницы паспорта" },
  admin: {
    group: ADMIN_GROUP.PRODUCT, useAsTitle: "title", defaultColumns: ["title", "key", "status", "updatedAt"],
    description: "Проект и две версии редактируются отдельно. Все страницы доступны только сотрудникам до запуска.",
    preview: (doc) => `${process.env.NEXT_PUBLIC_SERVER_URL}/passport-preview${doc?.key === "child" ? "?version=child" : ""}`,
  },
  access: { admin: adminPanelAccess, read: staffOnlyRead, create: contentCrud, update: contentCrud, delete: canHardDelete },
  versions: CONTENT_VERSIONS,
  fields: [
    { name: "key", type: "select", label: "Раздел", required: true, unique: true, options: [
      { label: "О проекте", value: "project" }, { label: "Взрослый паспорт", value: "adult" }, { label: "Детский паспорт", value: "child" },
    ] },
    { name: "status", type: "select", label: "Статус", defaultValue: "draft", required: true, options: [...CONTENT_STATUS_OPTIONS], admin: { position: "sidebar" } },
    { name: "title", type: "text", label: "Заголовок", required: true },
    { name: "summary", type: "textarea", label: "Краткое описание" },
    { name: "description", type: "textarea", label: "Описание" },
    { name: "rules", type: "textarea", label: "Правила использования" },
    { name: "heroImage", type: "upload", relationTo: "media", label: "Фотография" },
    { name: "routes", type: "relationship", relationTo: "routes", hasMany: true, label: "Маршруты" },
    { name: "places", type: "relationship", relationTo: "places", hasMany: true, label: "Места и достопримечательности" },
    { name: "articles", type: "relationship", relationTo: "articles", hasMany: true, label: "Материалы об Иркутске" },
    { name: "purchaseText", type: "textarea", label: "Как приобрести" },
    { name: "purchaseUrl", type: "text", label: "Ссылка для связи" },
  ],
};
