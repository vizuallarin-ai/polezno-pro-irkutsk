import { APIError, type CollectionConfig } from "payload";
import {
  adminFieldAccess,
  adminPanelAccess,
  contentCrud,
  contentDeleteAccess,
  photoReadAccess,
} from "../access";
import { ADMIN_GROUP } from "../admin-groups";
import {
  CONTENT_STATUS_OPTIONS,
  PHOTO_CATEGORY_OPTIONS,
  PHOTO_MODERATION_OPTIONS,
  PHOTO_RIGHTS_OPTIONS,
  PHOTO_TYPE_OPTIONS,
} from "../constants";
import {
  createAutoSlugBeforeValidate,
  SLUG_FIELD_ADMIN,
  SLUG_FIELD_LABEL,
} from "../hooks/auto-slug";
import { createContentDeleteGuard } from "../hooks/delete-guards";
import { revalidateAfterChange } from "../hooks/revalidate";
import { CONTENT_VERSIONS } from "../versioning";
import { validateRequiredSlug } from "../validators";
import { promotePendingMedia } from "@/lib/promote-pending-media";
import { assertReviewedReplacementPublication, preparePhotoReplacement, stampPhotoTransitions } from "../hooks/photo-replacement-rights";
import { proveFirstPhotoPublication } from "../hooks/photo-first-publication";

const CONSENT_VERSION = "2026-06-01";

export const Photos: CollectionConfig = {
  slug: "photos",
  labels: {
    singular: "Фото",
    plural: "Фото",
  },
  admin: {
    group: ADMIN_GROUP.EDITORIAL,
    useAsTitle: "title",
    defaultColumns: [
      "title",
      "category",
      "year",
      "street",
      "moderationStatus",
      "isHomeHero",
      "status",
      "updatedAt",
    ],
    listSearchableFields: [
      "title",
      "slug",
      "street",
      "place",
      "authorName",
      "sourceName",
    ],
    description:
      "Это отдельные публикации фотокаталога /explore/photos: у каждой есть название, описание и сведения о месте съёмки. Файл изображения загружается или выбирается в поле «Фото» из общей «Медиатеки». Публично показываются материалы со статусом «Опубликован» и модерацией «Одобрено».",
    preview: (doc) => {
      if (doc?.slug) {
        return `${process.env.NEXT_PUBLIC_SERVER_URL}/explore/photos/${doc.slug}`;
      }
      return null;
    },
  },
  versions: CONTENT_VERSIONS,
  access: {
    admin: adminPanelAccess,
    read: photoReadAccess,
    create: contentCrud,
    update: contentCrud,
    delete: contentDeleteAccess,
  },
  hooks: {
    beforeValidate: [
      createAutoSlugBeforeValidate({ sourceField: "title", fallback: "photo" }),
    ],
    beforeDelete: [createContentDeleteGuard()],
    beforeChange: [
      async ({ data, operation, originalDoc, req }) => {
        data = preparePhotoReplacement(data, originalDoc, operation);
        assertReviewedReplacementPublication(data, originalDoc, operation);
        const effective = operation === "update" && originalDoc ? {...originalDoc,...data} : data;
        if (data?.status === "published") {
          if (effective.moderationStatus !== "approved") {
            throw new APIError(
              "Нельзя опубликовать фото без одобрения модерации.",
              400,
            );
          }
          if (effective.rightsType === "unknown") {
            throw new APIError(
              "Нельзя опубликовать фото с неизвестными правами.",
              400,
            );
          }
          if (!effective.permissionConfirmed) {
            throw new APIError(
              "Нельзя опубликовать фото без подтверждения прав.",
              400,
            );
          }
        }

        if (
          operation === "create" &&
          data?.photoType === "user_submitted" &&
          !data.moderationStatus
        ) {
          data.moderationStatus = "pending";
          data.status = "draft";
        }

        const proposed = operation === "update" && originalDoc ? {...originalDoc,...data} : data;
        const firstPublicationProven = operation === "update" && originalDoc && originalDoc.status !== "published" &&
          !originalDoc.publishedAt && proposed.status === "published" ? await proveFirstPhotoPublication(originalDoc,req) : false;
        return stampPhotoTransitions(data, originalDoc, operation, new Date(), firstPublicationProven);
      },
    ],
    afterChange: [
      revalidateAfterChange,
      async ({ doc, previousDoc, req }) => {
        const becamePublished =
          doc.status === "published" && previousDoc?.status !== "published";
        if (!becamePublished) return doc;

        const imageRef = doc.image;
        const mediaId =
          typeof imageRef === "object" && imageRef !== null && "id" in imageRef
            ? (imageRef as { id: string | number }).id
            : imageRef;

        if (mediaId == null) return doc;

        try {
          await promotePendingMedia(req.payload, mediaId);
        } catch (err) {
          console.error("[photos] promotePendingMedia failed:", err);
        }
        return doc;
      },
    ],
  },
  fields: [
    {
      name: "title",
      type: "textarea",
      label: "Название / подпись",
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
      label: "Статус публикации",
      defaultValue: "draft",
      required: true,
      options: [...CONTENT_STATUS_OPTIONS],
      admin: { position: "sidebar" },
    },
    {
      name: "moderationStatus",
      type: "select",
      label: "Модерация",
      defaultValue: "approved",
      required: true,
      options: [...PHOTO_MODERATION_OPTIONS],
      admin: { position: "sidebar" },
    },
    {
      name: "image",
      type: "upload",
      relationTo: "media",
      label: "Фото",
      required: true,
      admin: { description: "Для замены загрузите новый файл в медиатеку и выберите его здесь. Сохраните запись как черновик: прежнее авторство и права будут сброшены при сохранении. Затем заполните сведения о новом фото, подтвердите права и опубликуйте. При лицензии необходимы действительное авторство или указанный правообладатель, текст лицензии и публичная HTTPS-ссылка на источник. Неизвестное авторство не придумывайте. Пользовательская фотография не заменяется: нужна новая заявка с новым согласием. Не заменяйте файл внутри существующей записи медиатеки." },
    },
    {
      name: "isHomeHero",
      type: "checkbox",
      label: "Главное фото главной страницы",
      defaultValue: false,
      admin: {
        position: "sidebar",
        description: "Используйте для одного согласованного hero-кадра. Он показывается первым на главной.",
      },
    },
    {
      name: "description",
      type: "textarea",
      label: "Описание",
    },
    {
      name: "category",
      type: "select",
      label: "Категория",
      required: true,
      options: [...PHOTO_CATEGORY_OPTIONS],
    },
    {
      name: "photoType",
      type: "select",
      label: "Тип фото",
      defaultValue: "modern",
      required: true,
      options: [...PHOTO_TYPE_OPTIONS],
    },
    {
      type: "row",
      fields: [
        {
          name: "year",
          type: "number",
          label: "Год",
          admin: { width: "33%" },
        },
        {
          name: "period",
          type: "text",
          label: "Период",
          admin: {
            width: "67%",
            description: "Например: «начало XX века», «1990-е»",
          },
        },
      ],
    },
    {
      type: "row",
      fields: [
        {
          name: "street",
          type: "text",
          label: "Улица",
        },
        {
          name: "place",
          type: "text",
          label: "Место",
        },
        {
          name: "district",
          type: "text",
          label: "Район",
        },
      ],
    },
    {
      type: "row",
      fields: [
        {
          name: "latitude",
          type: "number",
          label: "Широта",
        },
        {
          name: "longitude",
          type: "number",
          label: "Долгота",
        },
      ],
    },
    {
      type: "collapsible",
      label: "Авторство, источник и условия использования",
      admin: { initCollapsed: false },
      fields: [
        {
          name: "authorName",
          type: "text",
          label: "Автор фото",
          admin: { description: "Укажите действительное имя автора или указанного правообладателя именно этого изображения. Если лицензия не содержит автора, оставьте материал на проверке; не придумывайте имя. Заказанная фотография не означает автоматическое отсутствие авторства." },
        },
        {
          name: "sourceName",
          type: "text",
          label: "Источник",
        },
        {
          name: "sourceUrl",
          type: "text",
          label: "URL источника",
        },
        {
          name: "rightsType",
          type: "select",
          label: "Тип прав",
          defaultValue: "own_photo",
          required: true,
          options: [...PHOTO_RIGHTS_OPTIONS],
        },
        {
          name: "licenseText",
          type: "textarea",
          label: "Лицензия и условия показа",
          admin: { description: "Укажите точную лицензию и условия авторства, если применимы. Не переносите сведения с прежнего изображения." },
        },
        {
          name: "permissionConfirmed",
          type: "checkbox",
          label: "Права подтверждены",
          admin: { description: "Подтвердите разрешение или другое основание использования именно для текущего файла." },
          defaultValue: true,
        },
        {
          name: "imageAlt",
          type: "text",
          label: "Alt-текст",
          admin: {
            description:
              "Если пусто - генерируется из названия, места и года.",
          },
        },
      ],
    },
    {
      type: "collapsible",
      label: "Пара «было / стало»",
      admin: { initCollapsed: true },
      fields: [
        {
          name: "pairedPhoto",
          type: "relationship",
          relationTo: "photos",
          label: "Связанное фото (вторая часть пары)",
        },
        {
          name: "beforeAfterCaption",
          type: "textarea",
          label: "Описание изменений",
        },
        {
          name: "pairedPhotoYear",
          type: "number",
          label: "Год второго фото",
        },
      ],
    },
    {
      type: "collapsible",
      label: "Связи",
      admin: { initCollapsed: true },
      fields: [
        {
          name: "relatedArticles",
          type: "relationship",
          relationTo: "articles",
          hasMany: true,
          label: "Материалы",
        },
        {
          name: "relatedRoutes",
          type: "relationship",
          relationTo: "routes",
          hasMany: true,
          label: "Маршруты",
        },
      ],
    },
    {
      type: "collapsible",
      label: "Пользовательская отправка",
      admin: {
        initCollapsed: true,
        condition: (data) => data?.photoType === "user_submitted",
      },
      fields: [
        {
          name: "submittedByName",
          type: "text",
          label: "Имя отправителя",
          access: {
            read: adminFieldAccess,
            update: adminFieldAccess,
          },
        },
        {
          name: "submittedByContact",
          type: "text",
          label: "Контакт",
          access: {
            read: adminFieldAccess,
            update: adminFieldAccess,
          },
        },
        {
          name: "submittedByEmail",
          type: "email",
          label: "Email",
          access: {
            read: adminFieldAccess,
            update: adminFieldAccess,
          },
        },
        {
          name: "submittedAt",
          type: "date",
          label: "Дата отправки",
        },
        {
          name: "consentText",
          type: "textarea",
          label: "Текст согласия",
          admin: { readOnly: true },
        },
        {
          name: "consentVersion",
          type: "text",
          label: "Версия согласия",
          defaultValue: CONSENT_VERSION,
          admin: { readOnly: true },
        },
        {
          name: "rejectionReason",
          type: "textarea",
          label: "Причина отклонения",
        },
        {
          name: "reviewedAt",
          type: "date",
          label: "Дата проверки",
          admin: { readOnly: true },
        },
        {
          name: "reviewedBy",
          type: "text",
          label: "Проверил",
          admin: { readOnly: true },
        },
      ],
    },
    {
      name: "publishedAt",
      type: "date",
      label: "Дата публикации",
      admin: { position: "sidebar", readOnly: true },
    },
    {
      name: "seo",
      type: "group",
      label: "SEO",
      fields: [
        { name: "title", type: "text", label: "Meta Title" },
        { name: "description", type: "textarea", label: "Meta Description" },
        {
          name: "image",
          type: "upload",
          relationTo: "media",
          label: "OG Image",
        },
      ],
    },
  ],
};
