import type { CollectionConfig } from "payload";
import { ADMIN_GROUP } from "../admin-groups";
import path from "path";
import {
  adminPanelAccess,
  isStaff,
  mediaDeleteAccess,
  mediaReadAccess,
  mediaWriteAccess,
} from "../access";
import { validateEditorialCrop } from "../../lib/editorial-crop";
import { mediaBeforeDeleteGuard } from "../hooks/delete-guards";
import { assertNewMediaUploadIdentity } from "../hooks/photo-replacement-rights";
import { MEDIA_IMAGE_SIZES, scopedRestoreUpdateArgs, verifyPrivilegedMissingMediaRestore } from "../hooks/verified-media-restore";

export const Media: CollectionConfig = {
  slug: "media",
  labels: {
    singular: "Файл",
    plural: "Медиатека",
  },
  upload: {
    modifyResponseHeaders: ({ headers }) => {
      headers.set("Cache-Control", "private, no-store, max-age=0");
      return headers;
    },
    staticDir: path.resolve(
      process.env.PAYLOAD_ROOT?.trim() || process.cwd(),
      "public/media",
    ),
    imageSizes: MEDIA_IMAGE_SIZES.map(size=>({...size})),
    adminThumbnail: "thumbnail",
    mimeTypes: [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/svg+xml",
      "video/mp4",
      "video/webm",
      "audio/mpeg",
      "audio/ogg",
      "application/pdf",
    ],
  },
  admin: {
    group: ADMIN_GROUP.EDITORIAL,
    useAsTitle: "filename",
    description:
      "Общие файлы сайта: обложки, фотографии и документы. Здесь выбирают и загружают изображения для материалов; удаление используемого файла защищено от случайного разрыва ссылок.",
  },
  access: {
    admin: adminPanelAccess,
    read: mediaReadAccess,
    create: mediaWriteAccess,
    update: mediaWriteAccess,
    delete: mediaDeleteAccess,
  },
  hooks: {
    beforeOperation: [async ({ operation, overrideAccess, req, args }) => {
      const verifiedRestore = operation === "update" && overrideAccess === true && req.file
        ? await verifyPrivilegedMissingMediaRestore(args, req) : null;
      assertNewMediaUploadIdentity(operation, overrideAccess, req.file, Boolean(verifiedRestore));
      if(operation === "update" && verifiedRestore) {
        // Payload passes newArgs by reference and retains it on void return.
        // Mutate only this already verified single update, never collection config.
        Object.assign(args,scopedRestoreUpdateArgs(args,verifiedRestore));
      }
    }],
    beforeDelete: [mediaBeforeDeleteGuard],
  },
  fields: [
    {
      name: "editorialCrop", type: "json", label: "Кадрирование для сайта",
      validate: validateEditorialCrop,
      admin: { components: { Field: "./payload/components/EditorialCropField#default" } },
    },
    {
      name: "ownerMediaId",
      type: "text",
      label: "ID исходного медиа",
      unique: true,
      admin: {
        position: "sidebar",
        description: "Стабильная связь с owner-content манифестом.",
      },
    },
    {
      name: "sourceReference",
      type: "text",
      // Raw upstream provenance is staff-only, including populated REST/GraphQL media.
      // Trusted server projections may expose a separately validated HTTPS credit.
      access: { read: ({ req }) => isStaff({ req }) },
      label: "Источник файла",
      admin: { position: "sidebar" },
    },
    {
      name: "alt",
      type: "text",
      label: "Alt-текст",
    },
    {
      name: "caption",
      type: "text",
      label: "Подпись",
      admin: { description: "Описание именно этого файла. Для публикации фотографии создайте или выберите запись в разделе «Фото» и заполните авторство, источник и условия использования. Для замены загрузите новую запись медиатеки, не перезаписывайте старый файл." },
    },
    {
      name: "visibility",
      type: "select",
      label: "Публичный доступ",
      defaultValue: "public",
      required: true,
      options: [
        { label: "Публичный", value: "public" },
        { label: "Только staff (модерация)", value: "private" },
      ],
      admin: {
        position: "sidebar",
        description:
          "Private - не отдаётся в REST и не должен попадать в публичный каталог. User-submit создаёт private.",
      },
    },
  ],
};
