import { freshnessFields } from "../fields/freshness";
import { nativeFreshnessHook } from "../hooks/freshness";
import { ValidationError, type CollectionConfig } from "payload";
import { lexicalEditor, UploadFeature } from "@payloadcms/richtext-lexical";
import {
  adminPanelAccess,
  contentCrud,
  contentDeleteAccess,
  articleReadAccess,
} from "../access";
import { ADMIN_GROUP } from "../admin-groups";
import {
  ARTICLE_CATEGORY_OPTIONS,
  CONTENT_STATUS_OPTIONS,
  MATERIAL_TYPE_OPTIONS,
} from "../constants";
import { articleStatusSyncBeforeChange } from "../hooks/article-status-sync";
import {
  createAutoSlugBeforeValidate,
  SLUG_FIELD_ADMIN,
  SLUG_FIELD_LABEL,
} from "../hooks/auto-slug";
import { createContentDeleteGuard } from "../hooks/delete-guards";
import { revalidateAfterChange, revalidateAfterDelete } from "../hooks/revalidate";
import { ARTICLE_VERSIONS } from "../versioning";
import { validateRequiredSlug } from "../validators";
import { RelativeSafeLinkFeature } from "../lexical/safe-link-feature";
import { findUnsafeLexicalLinkUrls } from "../lexical/validate-safe-lexical-links";

export const Articles: CollectionConfig = {
  slug: "articles",
  labels: {
    singular: "Статья",
    plural: "Статьи",
  },
  admin: {
    group: ADMIN_GROUP.EDITORIAL,
    useAsTitle: "title",
    defaultColumns: ["title", "category", "status", "publishedAt", "updatedAt"],
    listSearchableFields: ["title", "subtitle", "excerpt", "slug"],
    description:
      "Статьи раздела /explore. Канонический контроль - «Статус публикации». На сайте видны только со статусом «Опубликован» (Payload _status синхронизируется автоматически).",
    preview: (doc) => {
      if (doc?.slug) {
        return `/api/preview?collection=articles&slug=${encodeURIComponent(String(doc.slug))}`;
      }
      return null;
    },
  },
  access: {
    admin: adminPanelAccess,
    read: articleReadAccess,
    create: contentCrud,
    update: contentCrud,
    delete: contentDeleteAccess,
  },
  versions: ARTICLE_VERSIONS,
  hooks: {
    beforeValidate: [
      ({ data }) => {
        const unsafeUrls = findUnsafeLexicalLinkUrls(data?.content);
        if (unsafeUrls.length) {
          throw new ValidationError({
            collection: "articles",
            errors: [{
              path: "content",
              message: "Ссылки в статье должны быть внутренними относительными адресами или безопасными URL.",
            }],
          });
        }
        return data;
      },
      createAutoSlugBeforeValidate({ sourceField: "title", fallback: "article" }),
    ],
    beforeChange: [articleStatusSyncBeforeChange, nativeFreshnessHook],
    beforeDelete: [createContentDeleteGuard()],
    afterChange: [revalidateAfterChange],
    afterDelete: [revalidateAfterDelete],
  },
  fields: [
    freshnessFields(),
    {
      name: "title",
      type: "textarea",
      label: "Заголовок",
      required: true,
    },
    {
      name: "subtitle",
      type: "textarea",
      label: "Подзаголовок",
      maxLength: 240,
      admin: { description: "Необязательно. Уточните заголовок второй строкой. На сайте она будет набрана тем же шрифтом, но мельче." },
    },
    {
      name: "excerpt",
      type: "textarea",
      label: "Краткое описание",
      required: true,
      admin: { description: "В одном-двух предложениях расскажите, о чём материал. Это основной текст под подзаголовком." },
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
      label: "Статус публикации",
      defaultValue: "draft",
      required: true,
      options: [...CONTENT_STATUS_OPTIONS],
      admin: {
        position: "sidebar",
        description:
          "Чтобы показать статью на сайте, выберите «Опубликован» и сохраните. Чтобы убрать статью с сайта, выберите «Скрыт» и сохраните.",
      },
    },
    {
      name: "materialType",
      type: "select",
      label: "Тип материала",
      options: [...MATERIAL_TYPE_OPTIONS],
      defaultValue: "article",
      admin: { position: "sidebar" },
    },
    {
      name: "category",
      type: "select",
      label: "Категория",
      required: true,
      options: [...ARTICLE_CATEGORY_OPTIONS],
    },
    {
      name: "tags",
      type: "array",
      label: "Теги",
      fields: [{ name: "tag", type: "text", label: "Тег", required: true }],
    },
    {
      name: "season",
      type: "select",
      label: "Сезон",
      options: [
        { label: "Весь год", value: "all" },
        { label: "Зима", value: "winter" },
        { label: "Весна", value: "spring" },
        { label: "Лето", value: "summer" },
        { label: "Осень", value: "autumn" },
      ],
      defaultValue: "all",
      admin: { position: "sidebar" },
    },
    {
      name: "isHiddenGem",
      type: "checkbox",
      label: "Неочевидное место",
      defaultValue: false,
      admin: { position: "sidebar" },
    },
    {
      name: "isFeatured",
      type: "checkbox",
      label: "Избранное",
      defaultValue: false,
      admin: { position: "sidebar" },
    },
    {
      name: "coverImage",
      type: "upload",
      relationTo: "media",
      label: "Обложка",
      admin: {
        description: "Выберите фотографию из медиатеки или загрузите новую. Если фото хранится на другом сайте, можно указать его адрес в поле ниже.",
      },
    },
    {
      name: "coverUrl",
      type: "text",
      label: "Обложка (URL)",
      admin: { position: "sidebar" },
    },
    {
      name: "videoUrl",
      type: "text",
      label: "Ссылка на видео",
      admin: { position: "sidebar" },
    },
    {
      name: "readTime",
      type: "number",
      label: "Время чтения (мин)",
      admin: { position: "sidebar" },
    },
    {
      name: "author",
      type: "text",
      label: "Автор (legacy)",
      admin: { position: "sidebar", hidden: true },
    },
    {
      name: "authorName",
      type: "text",
      label: "Автор",
      admin: { position: "sidebar" },
    },
    {
      name: "source",
      type: "text",
      label: "Источник",
      admin: { position: "sidebar" },
    },
    {
      name: "photoCredit",
      type: "text",
      label: "Фото: автор / кредит",
      admin: { position: "sidebar" },
    },
    {
      name: "historicalPeriod",
      type: "text",
      label: "Исторический период",
      admin: { position: "sidebar" },
    },
    {
      name: "year",
      type: "number",
      label: "Год",
      admin: { position: "sidebar" },
    },
    {
      name: "street",
      type: "text",
      label: "Улица",
      admin: { position: "sidebar" },
    },
    {
      name: "place",
      type: "text",
      label: "Место",
      admin: { position: "sidebar" },
    },
    {
      name: "district",
      type: "text",
      label: "Район",
      admin: { position: "sidebar" },
    },
    {
      name: "content",
      type: "richText",
      label: "Содержание",
      editor: lexicalEditor({
        features: ({ defaultFeatures }) => [
          ...defaultFeatures
            .filter((feature) => feature.key !== "upload")
            .map((feature) =>
              feature.key === "link" ? RelativeSafeLinkFeature() : feature,
            ),
          UploadFeature({
            collections: {
              media: {
                fields: [
                  {
                    name: "caption",
                    type: "text",
                    label: "Подпись к фотографии",
                    admin: {
                      description:
                        "Если оставить пустым, будет использована подпись из медиатеки.",
                    },
                  },
                  {
                    name: "credit",
                    type: "textarea",
                    label: "Авторство и лицензия",
                    admin: {
                      description:
                        "Укажите автора и лицензию, если они нужны для этого изображения.",
                    },
                  },
                ],
              },
            },
          }),
        ],
      }),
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
      name: "relatedPlaces",
      type: "relationship",
      relationTo: "places",
      label: "Связанные места",
      hasMany: true,
      admin: {
        description: "Свяжите опубликованную статью с достопримечательностями, о которых она рассказывает.",
      },
    },
    {
      name: "ctaText",
      type: "text",
      label: "Текст CTA-блока",
      admin: { description: "Например: «Записаться на экскурсию»" },
    },
    {
      name: "ctaLink",
      type: "text",
      label: "Ссылка CTA",
    },
    {
      name: "publishedAt",
      type: "date",
      label: "Дата публикации",
      admin: { position: "sidebar", date: { pickerAppearance: "dayAndTime" } },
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
