import type { CollectionConfig } from "payload";
import {
  adminPanelAccess,
  contentCrud,
  contentDeleteAccess,
  publishedOrStaff,
} from "../access";
import { ADMIN_GROUP } from "../admin-groups";
import { CONTENT_STATUS_OPTIONS } from "../constants";
import { createContentDeleteGuard } from "../hooks/delete-guards";
import { revalidateAfterChange } from "../hooks/revalidate";
import { CONTENT_VERSIONS } from "../versioning";

export const BusinessServices: CollectionConfig = {
  slug: "business-services",
  labels: {
    singular: "Услуга для бизнеса",
    plural: "Услуги для бизнеса",
  },
  admin: {
    group: ADMIN_GROUP.COMMERCIAL,
    useAsTitle: "title",
    defaultColumns: ["number", "title", "status", "updatedAt"],
    listSearchableFields: ["title", "businessServiceId", "description"],
    description:
      "Пять направлений из PDF. Стабильный ID и тип заявки сохраните; редакционные поля можно менять. Черновики не показываются посетителям.",
    preview: (doc) => {
      if (!doc?.slug) return null;
      const params = new URLSearchParams({
        collection: "business-services",
        slug: String(doc.slug),
      });
      return `${process.env.NEXT_PUBLIC_SERVER_URL}/api/preview?${params}`;
    },
  },
  versions: CONTENT_VERSIONS,
  access: {
    admin: adminPanelAccess,
    read: publishedOrStaff("status"),
    create: contentCrud,
    update: contentCrud,
    delete: contentDeleteAccess,
  },
  hooks: {
    beforeDelete: [createContentDeleteGuard()],
    afterChange: [revalidateAfterChange],
  },
  fields: [
    {
      name: "businessServiceId",
      type: "text",
      label: "ID направления (не менять)",
      required: true,
      unique: true,
      admin: {
        position: "sidebar",
        readOnly: true,
        description: "Связывает направление с формой B2B и существующей иконкой.",
      },
    },
    {
      name: "slug",
      type: "text",
      label: "Slug предпросмотра",
      required: true,
      unique: true,
      admin: { position: "sidebar" },
    },
    {
      type: "row",
      fields: [
        { name: "number", type: "text", label: "Номер", required: true, admin: { width: "20%" } },
        { name: "taskType", type: "text", label: "Тип заявки (не менять)", required: true, admin: { width: "80%", readOnly: true } },
      ],
    },
    {
      name: "status",
      type: "select",
      label: "Статус публикации",
      defaultValue: "draft",
      required: true,
      options: [...CONTENT_STATUS_OPTIONS],
      admin: {
        position: "sidebar",
        description: "Черновик виден в предпросмотре для staff, опубликованная услуга - на сайте.",
      },
    },
    { name: "title", type: "textarea", label: "Название направления", required: true },
    { name: "subtitle", type: "textarea", label: "Короткая подпись" },
    { name: "description", type: "textarea", label: "Описание", required: true },
    {
      name: "conditions",
      type: "textarea",
      label: "Стоимость и условия",
      defaultValue: "Условия по запросу.",
      admin: { description: "Не добавляйте тарифы или сроки без подтверждения владельца." },
    },
    {
      name: "tagsText",
      type: "textarea",
      label: "Короткие темы (по одной на строку)",
    },
    {
      name: "examplesText",
      type: "textarea",
      label: "Примеры задач (по одной на строку)",
    },
  ],
};
