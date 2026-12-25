import { validateSourceMarkFrame } from "@/lib/press-source-mark-frame";
import { freshnessFields } from "../fields/freshness";
import { pressFreshnessHook } from "../hooks/freshness";
import { revalidateAfterChange, revalidateAfterDelete } from "../hooks/revalidate";
import { validatePublicHttpsUrl } from "@/lib/contact-display";
import type { CollectionConfig } from "payload";
import { adminPanelAccess, canHardDelete, contentCrud, staffOnlyRead } from "../access";
import { ADMIN_GROUP } from "../admin-groups";
import { CONTENT_STATUS_OPTIONS } from "../constants";
import { CONTENT_VERSIONS } from "../versioning";

export const PassportPages: CollectionConfig = {
  slug: "passport-pages",
  labels: { singular: "Страница паспорта", plural: "Паспорт и СМИ о нас" },
  admin: {
    group: ADMIN_GROUP.TOURISM, useAsTitle: "title", defaultColumns: ["title", "key", "status", "updatedAt"],
    description: "Проект и две версии редактируются отдельно. Все страницы доступны только сотрудникам до запуска.",
    preview: (doc) => `${process.env.NEXT_PUBLIC_SERVER_URL}/passport-preview${doc?.key === "child" ? "?version=child" : ""}`,
  },
  access: { admin: adminPanelAccess, read: staffOnlyRead, create: contentCrud, update: contentCrud, delete: canHardDelete },
  versions: CONTENT_VERSIONS,
  hooks: { beforeChange:[pressFreshnessHook], afterChange:[revalidateAfterChange], afterDelete:[revalidateAfterDelete] },
  fields: [
    { name: "key", type: "select", label: "Раздел", required: true, unique: true, options: [
      { label: "О проекте", value: "project" }, { label: "Взрослый паспорт", value: "adult" }, { label: "Детский паспорт", value: "child" },
    ] },
    { name: "status", type: "select", label: "Статус", defaultValue: "draft", required: true, options: [...CONTENT_STATUS_OPTIONS], admin: { position: "sidebar" } },
    { name: "title", type: "textarea", label: "Заголовок", required: true },
    { name: "summary", type: "textarea", label: "Краткое описание" },
    { name: "description", type: "textarea", label: "Описание" },
    { name: "rules", type: "textarea", label: "Правила использования" },
    { name: "heroImage", type: "upload", relationTo: "media", label: "Фотография" },
    { name: "gallery", type: "array", label: "Галерея паспорта", maxRows: 12,
      admin: { condition: (data) => data.key === "adult", description: "Выберите существующие оригиналы из медиатеки, перетащите строки для порядка. Кадрирование действует только в этой галерее. Предпросмотр страницы позволяет проверить телефон и компьютер." },
      fields: [
        { name: "image", type: "upload", relationTo: "media", required: true, label: "Оригинал изображения" },
        { name: "caption", type: "text", label: "Подпись (в т.ч. пример печатей)" },
        { name: "fit", type: "select", defaultValue: "contain", required: true, label: "Масштабирование", options: [{label:"Целиком",value:"contain"},{label:"Заполнить кадр",value:"cover"}] },
        { name: "x", type: "number", min: 0, max: 100, defaultValue: 50, label: "Положение по горизонтали (%)" },
        { name: "y", type: "number", min: 0, max: 100, defaultValue: 50, label: "Положение по вертикали (%)" },
        { name: "zoom", type: "number", min: 1, max: 2, defaultValue: 1, label: "Приближение (1–2)" },
      ],
    },

    { name: "routes", type: "relationship", relationTo: "routes", hasMany: true, label: "Маршруты" },
    { name: "places", type: "relationship", relationTo: "places", hasMany: true, label: "Места и достопримечательности" },
    { name: "articles", type: "relationship", relationTo: "articles", hasMany: true, label: "Материалы об Иркутске" },
    {
      name: "mediaCoverageEnabled",
      type: "checkbox",
      label: "Показывать раздел «СМИ о нас»",
      defaultValue: true,
      admin: { condition: (data) => data.key === "project", description: "Единая база СМИ для /press, главной и паспорта (по теме)." },
    },
    {
      name: "mediaCoverage",
      type: "array",
      label: "СМИ о нас — публикации",
      labels: { singular: "публикацию", plural: "публикации" },
      admin: { condition: (data) => data.key === "project", description: "На сайте сначала свежие даты публикаций. При одинаковой дате сохраняется порядок строк. Черновики скрыты от посетителей." },
      fields: [
        freshnessFields(),
        { name: "topic", type: "select", label: "Тема", options: [{label:"Паспорт",value:"passport"},{label:"Проект",value:"project"},{label:"Экскурсии",value:"excursions"},{label:"Мероприятия",value:"events"},{label:"Другое",value:"other"}], admin:{description:"Без темы материал остаётся в общем разделе СМИ. Для показа на странице паспорта выберите «Паспорт»."} },
        { name: "sourceMark", type: "upload", relationTo: "media", label: "Логотип / аватар источника", admin:{description:"Только разрешённое изображение. Без него будет использована нейтральная монограмма."} },
        { name: "sourceMarkFrame", type: "json", label: "Кадр логотипа", validate: validateSourceMarkFrame, admin: { components: { Field: "./payload/components/PressSourceMarkFrameField#default" } } },

        { name: "outlet", type: "text", label: "Название СМИ", required: true },
        { name: "title", type: "textarea", label: "Заголовок карточки" },
        { name: "description", type: "textarea", label: "Краткое описание" },
        { name: "publishedAt", type: "date", label: "Дата публикации", admin: { date: { pickerAppearance: "dayOnly" } } },
        { name: "type", type: "select", label: "Тип публикации", required: true, defaultValue: "article", options: [{ label: "Статья", value: "article" }, { label: "Видеосюжет", value: "video" }] },
        { name: "image", type: "upload", relationTo: "media", label: "Изображение", admin: { description: "Используйте изображение, на которое получено разрешение." } },
        { name: "url", type: "text", label: "Ссылка на оригинал", validate: validatePublicHttpsUrl, admin: { description: "Укажите полную HTTPS-ссылку. Она необходима для показа материала." } },
        { name: "status", type: "select", label: "Статус", required: true, defaultValue: "draft", options: [{ label: "Черновик", value: "draft" }, { label: "Опубликован", value: "published" }] },
      ],
    },
    { name: "purchaseText", type: "textarea", label: "Как приобрести" },
    { name: "purchaseUrl", type: "text", label: "Ссылка для связи" },
  ],
};
