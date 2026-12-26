import { APIError, type CollectionConfig } from "payload";
import { PLACE_CATEGORY_OPTIONS } from "@/lib/content-labels";
import {
  canAccessSystemCollections,
  staffOnlyRead,
  adminPanelAccess,
  contentCrud,
} from "../access";
import { ADMIN_GROUP } from "../admin-groups";
import { revalidateAfterChange } from "../hooks/revalidate";
import { CONTENT_VERSIONS } from "../versioning";

export const Places: CollectionConfig = {
  slug: "places",
  labels: { singular: "Место", plural: "Места и достопримечательности" },
  admin: {
    useAsTitle: "title",
    defaultColumns: ["title", "category", "isLocalGem", "updatedAt"],
    group: ADMIN_GROUP.EDITORIAL,
    hidden: false,
    description:
      "Чтобы показать страницу места, добавьте его в список достопримечательностей главной страницы в настройках сайта. Чтобы убрать страницу с сайта, снимите место с этого списка. Статьи о месте связываются в разделе «Статьи». Изменения можно вернуть через историю версий.",
  },
  access: {
    // The editor already owns content mutations: allow matching list/select/read.
    // Raw collection access (including versions) stays private to staff.
    admin: adminPanelAccess,
    read: staffOnlyRead,
    readVersions: staffOnlyRead,
    create: contentCrud,
    update: contentCrud,
    delete: canAccessSystemCollections,
  },
  versions: CONTENT_VERSIONS,
  hooks: {
    beforeValidate: [({ data, originalDoc }) => {
      if (!data) return data;
      const route = Object.prototype.hasOwnProperty.call(data, "sourceRouteId") ? data.sourceRouteId : originalDoc?.sourceRouteId;
      const point = Object.prototype.hasOwnProperty.call(data, "sourceRoutePointId") ? data.sourceRoutePointId : originalDoc?.sourceRoutePointId;
      const supplemental = Object.prototype.hasOwnProperty.call(data, "sourceRouteSupplemental") ? data.sourceRouteSupplemental : originalDoc?.sourceRouteSupplemental;
      const description = Object.prototype.hasOwnProperty.call(data, "description") ? data.description : originalDoc?.description;
      if (supplemental === true && (route == null || point == null || typeof description !== "string" || !description.trim())) {
        throw new APIError("Для дополнительной истории нужны оба ID источника и самостоятельное описание места.", 400);
      }
      if (route == null && point == null) return data;
      if (!Number.isSafeInteger(route) || route <= 0 || typeof point !== "string" ||
          !point.length || point.length > 128 || point.trim() !== point) {
        throw new APIError("Укажите обе части ссылки на исходную точку маршрута или очистите обе.", 400);
      }
      return data;
    }],
    afterChange: [revalidateAfterChange],
  },
  fields: [
    {
      name: "sourceRouteSupplemental",
      type: "checkbox",
      label: "Дополнительная история маршрута",
      defaultValue: false,
      admin: { description: "Сохраняет самостоятельное описание и координаты места. Текст маршрута показывается отдельно." },
    },
    {
      name: "sourceRouteId",
      type: "number",
      label: "ID исходного маршрута",
      admin: { description: "Только для согласованного связанного места. Авторский текст берётся из опубликованной точки бесплатного маршрута." },
    },
    {
      name: "sourceRoutePointId",
      type: "text",
      label: "Стабильный ID исходной точки",
      admin: { description: "Заполняется вместе с ID маршрута после проверки. Не меняйте идентификаторы без сверки каталога." },
    },
    {
      name: "title",
      type: "textarea",
      label: "Название места",
      required: true,
    },
    {
      name: "slug",
      type: "text",
      label: "Ссылка на сайте",
      required: true,
      unique: true,
      admin: { position: "sidebar" },
    },
    {
      name: "category",
      type: "select",
      label: "Категория",
      options: [...PLACE_CATEGORY_OPTIONS],
    },
    {
      name: "address",
      type: "text",
      label: "Адрес",
    },
    {
      name: "coordinates",
      type: "group",
      label: "Координаты",
      fields: [
        { name: "lat", type: "number", label: "Широта", required: true },
        { name: "lng", type: "number", label: "Долгота", required: true },
      ],
    },
    {
      name: "photos",
      type: "array",
      label: "Фотографии",
      fields: [
        { name: "image", type: "upload", relationTo: "media", required: true },
        { name: "caption", type: "text", label: "Подпись" },
      ],
    },
    {
      name: "description",
      type: "textarea",
      label: "Описание",
    },
    {
      name: "tags",
      type: "array",
      label: "Теги",
      fields: [{ name: "tag", type: "text" }],
    },
    {
      name: "isLocalGem",
      type: "checkbox",
      label: "Место от локалов",
      defaultValue: false,
      admin: { position: "sidebar" },
    },
    {
      name: "workingHours",
      type: "text",
      label: "Часы работы",
    },
    {
      name: "website",
      type: "text",
      label: "Веб-сайт",
    },
  ],
};
