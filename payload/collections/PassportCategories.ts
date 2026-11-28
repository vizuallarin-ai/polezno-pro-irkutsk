import type { CollectionConfig } from "payload";
import { adminPanelAccess, canHardDelete, contentCrud, staffOnlyRead } from "../access";
import { ADMIN_GROUP } from "../admin-groups";
import { CONTENT_STATUS_OPTIONS } from "../constants";
import { CONTENT_VERSIONS } from "../versioning";

export const PassportCategories: CollectionConfig = {
  slug: "passport-categories",
  labels: { singular: "Категория партнёров", plural: "Категории партнёров" },
  admin: { group: ADMIN_GROUP.PRODUCT, useAsTitle: "name", defaultColumns: ["name", "slug", "status"] },
  access: { admin: adminPanelAccess, read: staffOnlyRead, create: contentCrud, update: contentCrud, delete: canHardDelete },
  versions: CONTENT_VERSIONS,
  fields: [
    { name: "name", type: "text", label: "Название", required: true },
    { name: "slug", type: "text", label: "Системный адрес", required: true, unique: true },
    { name: "order", type: "number", label: "Порядок", defaultValue: 0 },
    { name: "status", type: "select", label: "Статус", defaultValue: "draft", required: true, options: [...CONTENT_STATUS_OPTIONS] },
  ],
};
