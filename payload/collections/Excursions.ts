import { recommendedField, preserveCatalogOrderOnRestore, captureCatalogEditorialWrite } from '../hooks/catalog-order';
import type { CollectionConfig } from "payload";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import {
  adminPanelAccess,
  contentCrud,
  contentDeleteAccess,
  publishedOrStaff,
} from "../access";
import { ADMIN_GROUP } from "../admin-groups";
import { CONTENT_STATUS_OPTIONS, EXCURSION_FORMAT_OPTIONS } from "../constants";
import {
  createAutoSlugBeforeValidate,
  SLUG_FIELD_ADMIN,
  SLUG_FIELD_LABEL,
} from "../hooks/auto-slug";
import { createContentDeleteGuard } from "../hooks/delete-guards";
import { excursionPublishGuardBeforeValidate } from "../hooks/publish-guards";
import { revalidateAfterChange } from "../hooks/revalidate";
import { CONTENT_VERSIONS } from "../versioning";
import { validateRequiredSlug } from "../validators";
import { validateCardPresentation } from "@/lib/card-presentation";
import { captureCardPresentationWrite, cardPresentationBeforeValidate, redactPrivateCardPresentation, protectCardPresentationQueries } from "../hooks/card-presentation";

export const Excursions: CollectionConfig = {
  slug: "excursions",
  orderable: true,
  defaultSort: "_order",
  labels: {
    singular: "Экскурсия",
    plural: "Экскурсии",
  },
  admin: {
    group: ADMIN_GROUP.TOURISM,
    useAsTitle: "title",
    defaultColumns: ["title", "format", "price", "duration", "status", "recommended", "updatedAt"],
    listSearchableFields: ["title", "slug", "shortDescription"],
    description:
      "Порядок карточек на /map: перетаскивайте строки в режиме сортировки «Порядок». Коммерческие экскурсии. Если список пуст - начните с одной флагманской. Черновик можно сохранить неполным; для публикации нужны цена (или «по запросу»), длительность и описание.",
    preview: (doc) => {
      if (doc?.slug) {
        const params = new URLSearchParams({
          collection: "excursions",
          slug: String(doc.slug),
        });
        return `${process.env.NEXT_PUBLIC_SERVER_URL}/api/preview?${params}`;
      }
      return null;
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
    beforeOperation: [captureCatalogEditorialWrite, captureCardPresentationWrite, protectCardPresentationQueries],
    beforeValidate: [
      createAutoSlugBeforeValidate({ sourceField: "title", fallback: "excursion" }),
      excursionPublishGuardBeforeValidate,
      cardPresentationBeforeValidate,
    ],
    beforeChange: [preserveCatalogOrderOnRestore],
    beforeDelete: [createContentDeleteGuard()],
    afterChange: [revalidateAfterChange],
    afterRead: [redactPrivateCardPresentation],
  },
  fields: [
    recommendedField,
    {
      name: "ownerContentId",
      type: "text",
      label: "ID исходного материала",
      unique: true,
      admin: {
        position: "sidebar",
        description: "Стабильная связь с записью owner-content intake.",
      },
    },
    {
      name: "sourceReference",
      type: "text",
      label: "Источник",
      admin: { position: "sidebar" },
    },
    {
      name: "publishChecklist",
      type: "ui",
      admin: {
        components: {
          Field: "./payload/components/ExcursionPublishChecklist#default",
        },
      },
    },
    {
      name: "title",
      type: "textarea",
      label: "Название",
      required: true,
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
      admin: {
        position: "sidebar",
        description:
          "Черновик - не на сайте. «Опубликован» - нужна цена или «по запросу», длительность и описание.",
      },
    },
    {
      name: "format",
      type: "select",
      label: "Формат",
      required: true,
      options: [...EXCURSION_FORMAT_OPTIONS],
    },
    {
      name: "shortDescription",
      type: "textarea",
      label: "Краткое описание",
      required: true,
    },
    {
      name: "fullDescription",
      type: "textarea",
      label: "Полное описание",
    },
    {
      name: "durationText",
      type: "text",
      label: "Длительность (как в источнике)",
      admin: {
        description: "Используйте для диапазона или составного формата, если одной длительности в минутах недостаточно.",
      },
    },
    {
      name: "meetingPoint",
      type: "textarea",
      label: "Место встречи / начало",
    },
    {
      name: "transport",
      type: "text",
      label: "Транспорт",
    },
    {
      name: "pricingDetails",
      type: "textarea",
      label: "Тарифы из источника (текст)",
      admin: {
        description: "Исходная формулировка из PDF для сверки. Структурируйте варианты в таблице ниже. До подтверждения владельца публикация закрыта.",
      },
    },
    {
      name: "pricingOptions",
      type: "array",
      label: "Варианты тарифов",
      admin: {
        description: "Отдельная строка для каждого формата/варианта. Не сводите групповой и персональный тариф к одной цене.",
      },
      fields: [
        {
          type: "row",
          fields: [
            { name: "variantName", type: "textarea", label: "Вариант программы", admin: { width: "60%" } },
            { name: "durationText", type: "text", label: "Длительность", admin: { width: "40%" } },
          ],
        },
        {
          type: "row",
          fields: [
            {
              name: "priceAmount",
              type: "number",
              label: "Стоимость (₽)",
              min: 0,
              admin: { width: "33%" },
            },
            {
              name: "priceUnit",
              type: "select",
              label: "За что цена",
              required: true,
              defaultValue: "group",
              options: [
                { label: "За группу", value: "group" },
                { label: "С человека", value: "person" },
                { label: "По запросу", value: "request" },
              ],
              admin: { width: "33%" },
            },
            { name: "groupSize", type: "text", label: "Размер группы", admin: { width: "34%" } },
          ],
        },
        {
          type: "row",
          fields: [
            { name: "additionalPriceAmount", type: "number", label: "Сверх лимита (₽/чел.)", min: 0, admin: { width: "33%" } },
            { name: "additionalAfterParticipants", type: "number", label: "После участников", min: 1, admin: { width: "33%" } },
            { name: "conditions", type: "textarea", label: "Условия варианта", admin: { width: "34%" } },
          ],
        },
      ],
    },
    {
      name: "ownerTermsConfirmed",
      type: "checkbox",
      label: "Тарифы и условия подтверждены Алёной",
      defaultValue: false,
      admin: {
        position: "sidebar",
        description: "Отметьте после сверки актуальности тарифов и условий с владельцем.",
      },
    },
    {
      name: "priceOnRequest",
      type: "checkbox",
      label: "Цена по запросу",
      defaultValue: false,
      admin: {
        position: "sidebar",
        description: "Включите, если цену сообщаете после заявки.",
      },
    },
    {
      name: "price",
      type: "number",
      label: "Цена от (₽)",
      min: 0,
      admin: {
        condition: (_, siblingData) => !siblingData?.priceOnRequest,
        description: "Обязательна при публикации, если не включено «Цена по запросу».",
      },
    },
    {
      name: "duration",
      type: "number",
      label: "Длительность (мин)",
      admin: {
        position: "sidebar",
        description: "Обязательна при публикации.",
      },
    },
    {
      name: "groupSize",
      type: "text",
      label: "Размер группы",
      admin: { description: "Например: до 12 человек" },
    },
    {
      name: "bookingCta",
      type: "text",
      label: "Текст кнопки записи",
      defaultValue: "Записаться на экскурсию",
      admin: { description: "Кнопка ведёт в существующую форму контакта с названием и ID экскурсии." },
    },
    {
      name: "includes",
      type: "array",
      label: "Включено",
      fields: [{ name: "item", type: "text", label: "Пункт", required: true }],
    },
    {
      name: "excludes",
      type: "array",
      label: "Не включено",
      fields: [{ name: "item", type: "text", label: "Пункт", required: true }],
    },
    {
      name: "cover",
      type: "upload",
      relationTo: "media",
      label: "Обложка",
    },
    {
      name: "cardPresentation",
      type: "json",
      label: "Оформление карточки",
      validate: validateCardPresentation,
      admin: { components: { Field: "./payload/components/ExcursionCardPresentationField#default" } },
    },
    {
      name: "coverUrl",
      type: "text",
      label: "Обложка (URL)",
      admin: {
        position: "sidebar",
        description: "Альтернатива загрузке файла. Обычно достаточно одного варианта.",
      },
    },
    {
      name: "relatedRoutes",
      type: "relationship",
      relationTo: "routes",
      label: "Связанные маршруты",
      hasMany: true,
    },
    {
      name: "guide",
      type: "relationship",
      relationTo: "guides",
      label: "Гид",
    },
    {
      name: "content",
      type: "richText",
      label: "Подробное описание (не используется сайтом)",
      editor: lexicalEditor({
        features: ({ defaultFeatures }) => [...defaultFeatures],
      }),
      admin: {
        hidden: true,
        description:
          "Legacy Lexical field - сайт читает shortDescription/fullDescription. Данные сохранены.",
      },
    },
    {
      name: "isFeatured",
      type: "checkbox",
      label: "На главной",
      defaultValue: false,
      admin: { position: "sidebar" },
    },
    {
      name: "showInRoutesPage",
      type: "checkbox",
      label: "Показывать на странице маршрутов",
      defaultValue: true,
      admin: {
        position: "sidebar",
        description:
          "Если выключено - экскурсия доступна только по прямой ссылке /excursions/[slug].",
      },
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
