import { freshnessFields } from "../fields/freshness";
import { nativeFreshnessHook } from "../hooks/freshness";
import type { CollectionConfig } from "payload";
import {
  adminPanelAccess,
  contentCrud,
  staffOnlyRead,
  contentDeleteAccess,
  publishedOrStaff,
} from "../access";
import { ADMIN_GROUP } from "../admin-groups";
import { CONTENT_STATUS_OPTIONS, EVENT_CATEGORY_OPTIONS } from "../constants";
import {
  createAutoSlugBeforeValidate,
  SLUG_FIELD_ADMIN,
  SLUG_FIELD_LABEL,
} from "../hooks/auto-slug";
import { createContentDeleteGuard } from "../hooks/delete-guards";
import { revalidateAfterChange } from "../hooks/revalidate";
import { validateRequiredSlug } from "../validators";

export const Events: CollectionConfig = {
  slug: "events",
  labels: {
    singular: "Событие",
    plural: "События",
  },
  admin: {
    group: ADMIN_GROUP.TOURISM,
    useAsTitle: "title",
    defaultColumns: ["title", "category", "startDate", "status", "isPast", "updatedAt"],
    listSearchableFields: ["title", "venue", "slug"],
    description: "Календарь событий на /events. Публично - только опубликованные.",
    preview: (doc) => {
      if (doc?.slug) {
        return `${process.env.NEXT_PUBLIC_SERVER_URL}/events/${doc.slug}`;
      }
      return null;
    },
  },
  access: {
    admin: adminPanelAccess,
    read: publishedOrStaff("status"),
    create: contentCrud,
    update: contentCrud,
    delete: contentDeleteAccess,
  },
  hooks: {
    beforeValidate: [
      createAutoSlugBeforeValidate({ sourceField: "title", fallback: "event" }),
    ],
    beforeDelete: [createContentDeleteGuard()],
    beforeChange: [
      nativeFreshnessHook,
      ({ data }) => {
        if (data?.startDate) {
          const end = data.endDate
            ? new Date(data.endDate)
            : new Date(data.startDate);
          data.isPast = end.getTime() < Date.now();
        }
        return data;
      },
    ],
    afterChange: [revalidateAfterChange],
  },
  fields: [
    freshnessFields(),
    {
      name: "title",
      type: "textarea",
      label: "Заголовок мероприятия",
      required: true,
    },
    {
      name: "subtitle",
      type: "textarea",
      label: "Подзаголовок / формат встречи",
      admin: {description:"Например, Нескучный лекторий. Не повторяйте заголовок."},
    },
    {
      name: "slug",
      type: "text",
      label: SLUG_FIELD_LABEL,
      required: true,
      unique: true,
      validate: validateRequiredSlug,
      admin: SLUG_FIELD_ADMIN,
    },
    {
      name: "status",
      type: "select",
      label: "Статус",
      defaultValue: "draft",
      required: true,
      options: [...CONTENT_STATUS_OPTIONS],
      admin: { position: "sidebar" },
    },
    {
      name: "isPast",
      type: "checkbox",
      label: "Прошло",
      admin: {
        readOnly: true,
        position: "sidebar",
        description: "Обновляется при сохранении по дате окончания.",
      },
    },
    {
      name: "category",
      type: "select",
      label: "Категория",
      required: true,
      options: [...EVENT_CATEGORY_OPTIONS],
    },
    {
      name: "startDate",
      type: "date",
      label: "Дата начала",
      required: true,
      admin: { date: { pickerAppearance: "dayAndTime" } },
    },
    {
      name: "endDate",
      type: "date",
      label: "Дата окончания",
      admin: { date: { pickerAppearance: "dayAndTime" } },
    },
    {
      name: "venue",
      type: "text",
      label: "Место проведения",
      required: true,
    },
    {
      name: "address",
      type: "text",
      label: "Адрес",
    },
    {
      name: "coverImage",
      type: "upload",
      relationTo: "media",
      label: "Афиша / обложка",
      admin: { description: "Загрузите афишу целиком. На сайте она показывается без обрезки." },
    },
    {
      name: "description",
      type: "textarea",
      label: "Краткое описание",
    },
    {
      name: "showFullDescription",
      type: "checkbox",
      defaultValue: false,
      label: "Показывать полную программу на сайте",
      admin: {description:"Включайте после проверки содержания. При выключении сайт показывает краткое описание, прежний текст сохраняется закрытым."},
    },
    {
      name: "fullDescription",
      type: "textarea",
      label: "Полная программа / описание",
      access: {read: ({req,doc,siblingData}) => staffOnlyRead({req}) === true || ((doc?.status ?? siblingData?.status) === "published" && (doc?.showFullDescription ?? siblingData?.showFullDescription) === true)},
      admin: {

        description: "Полная программа на странице мероприятия. Не дублируйте краткое описание. При пустом поле показывается краткое описание.",
      },
    },
    {
      name: "ticketUrl",
      type: "text",
      label: "Ссылка на билеты",
    },
    {
      name: "hasApplicationForm",
      type: "checkbox",
      label: "Принимать заявки через сайт",
      defaultValue: false,
      admin: {
        description: "Показывать кнопку «Записаться» для опубликованного предстоящего мероприятия. Это заявка на участие, а не подтвержденная бронь.",
      },
    },
    {
      name: "price",
      type: "text",
      label: "Стоимость (текст)",
    },
    {
      name: "relatedRoute",
      type: "relationship",
      relationTo: "routes",
      label: "Связанный маршрут",
    },
    {
      name: "relatedExcursion",
      type: "relationship",
      relationTo: "excursions",
      label: "Связанная экскурсия",
    },
    {
      name: "isFeatured",
      type: "checkbox",
      label: "На главной",
      defaultValue: false,
      admin: { position: "sidebar" },
    },
    {
      name: "seo",
      type: "group",
      label: "SEO",
      fields: [
        { name: "title", type: "text", label: "Meta Title" },
        { name: "description", type: "textarea", label: "Meta Description" },
        { name: "image", type: "upload", relationTo: "media", label: "OG Image" },
      ],
    },
  ],
};
