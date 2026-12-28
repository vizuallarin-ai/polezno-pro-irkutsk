import { redactUnpublishedRoutePoints, protectRoutePointQueries } from "../hooks/route-point-privacy";
import { freshnessFields, routeFirstPublishedField } from "../fields/freshness";
import { nativeFreshnessHook } from "../hooks/freshness";
import { recommendedField, preserveCatalogOrderOnRestore, captureCatalogEditorialWrite } from '../hooks/catalog-order';
import type { CollectionConfig } from "payload";
import {
  adminPanelAccess,
  contentCrud,
  contentDeleteAccess,
  publishedOrStaff,
} from "../access";
import { ADMIN_GROUP } from "../admin-groups";
import {
  createAutoSlugBeforeValidate,
  SLUG_FIELD_ADMIN,
  SLUG_FIELD_LABEL,
} from "../hooks/auto-slug";
import { createContentDeleteGuard } from "../hooks/delete-guards";
import { routePublishGuardBeforeValidate } from "../hooks/publish-guards";
import { revalidateAfterChange } from "../hooks/revalidate";
import { syncRouteGeometryBeforeChange } from "../hooks/sync-route-geometry";
import { CONTENT_VERSIONS } from "../versioning";
import {
  CONTENT_STATUS_OPTIONS,
  ROUTE_ACCESS_OPTIONS,
  ROUTE_CATEGORY_OPTIONS,
  ROUTE_DIFFICULTY_OPTIONS,
  ROUTE_FORMAT_OPTIONS,
} from "../constants";
import { validateRequiredSlug } from "../validators";
import { validatePublicHttpsUrl } from "@/lib/contact-display";
import { validateCardPresentation } from "@/lib/card-presentation";
import { captureCardPresentationWrite, cardPresentationBeforeValidate, redactPrivateCardPresentation } from "../hooks/card-presentation";

const routePointFields = [
  {
    name: "title",
    type: "textarea" as const,
    label: "Название точки",
    required: true,
  },
  {
    name: "lat",
    type: "number" as const,
    label: "Широта (lat)",
    required: true,
    admin: {
      description: "Например: 52.2890. Можно скопировать из Яндекс.Карт или Google Maps.",
    },
  },
  {
    name: "lng",
    type: "number" as const,
    label: "Долгота (lng)",
    required: true,
    admin: {
      description: "Например: 104.2800. Порядок: lat, lng.",
    },
  },
  {
    name: "description",
    type: "textarea" as const,
    label: "Описание",
  },
  {
    name: "descriptionVerbatim",
    type: "checkbox" as const,
    label: "Авторский текст дословно",
    defaultValue: false,
    admin: { description: "Включайте только для согласованного авторского описания точки. Слова, знаки, пробелы и переносы сохраняются без автоформатирования." },
  },
  {
    name: "editorialNote",
    type: "textarea" as const,
    label: "Примечание редакции",
    admin: { description: "Отдельно от авторского рассказа. Только проверенное уточнение или явно обозначенная неопределённость." },
  },
  {
    name: "editorialNoteSource",
    type: "text" as const,
    label: "Источник примечания (HTTPS)",
    validate: validatePublicHttpsUrl,
  },
  {
    name: "whatToNotice",
    type: "textarea" as const,
    label: "На что обратить внимание",
  },
  {
    name: "timeOnSite",
    type: "text" as const,
    label: "Время на точке",
    admin: { description: "Например: 15 мин" },
  },
  {
    name: "image",
    type: "upload" as const,
    relationTo: "media" as const,
    label: "Фото",
  },
  {
    name: "order",
    type: "number" as const,
    label: "Порядок",
    defaultValue: 0,
    admin: { description: "Меньшее число - раньше в маршруте." },
  },
  {
    name: "published",
    type: "checkbox" as const,
    label: "Показывать на сайте",
    defaultValue: true,
  },
];

export const Routes: CollectionConfig = {
  slug: "routes",
  orderable: true,
  defaultSort: "_order",
  labels: {
    singular: "Маршрут",
    plural: "Маршруты",
  },
  admin: {
    group: ADMIN_GROUP.TOURISM,
    useAsTitle: "title",
    defaultColumns: ["title", "category", "format", "type", "status", "recommended", "updatedAt"],
    description:
      "Порядок карточек на /map: перетаскивайте строки в режиме сортировки «Порядок». Маршруты для карты /map. Если список пуст - добавьте первый маршрут с точками. Для публикации нужны описание и хотя бы одна точка с координатами.",
  },
  forceSelect: { routePoints: { published: true } },
  versions: CONTENT_VERSIONS,
  access: {
    admin: adminPanelAccess,
    read: publishedOrStaff("status"),
    create: contentCrud,
    update: contentCrud,
    delete: contentDeleteAccess,
  },
  hooks: {
    beforeOperation: [captureCatalogEditorialWrite, captureCardPresentationWrite, protectRoutePointQueries],
    beforeValidate: [
      createAutoSlugBeforeValidate({ sourceField: "title", fallback: "route" }),
      routePublishGuardBeforeValidate,
      cardPresentationBeforeValidate,
    ],
    beforeChange: [preserveCatalogOrderOnRestore, syncRouteGeometryBeforeChange, nativeFreshnessHook],
    beforeDelete: [createContentDeleteGuard()],
    afterChange: [revalidateAfterChange],
    afterRead: [redactUnpublishedRoutePoints, redactPrivateCardPresentation],
  },
  fields: [
    recommendedField,
    freshnessFields(),
    routeFirstPublishedField,
    {
      type: "tabs",
      tabs: [
        {
          label: "Основное",
          fields: [
            {
              name: "publishChecklist",
              type: "ui",
              admin: {
                components: {
                  Field: "./payload/components/RoutePublishChecklist#default",
                },
              },
            },
            {
              name: "title",
              type: "textarea",
              label: "Название маршрута",
              required: true,
            },
            {
              name: "category",
              type: "select",
              label: "Категория",
              required: true,
              options: [...ROUTE_CATEGORY_OPTIONS],
            },
            {
              name: "format",
              type: "select",
              label: "Формат",
              defaultValue: "walking",
              options: [...ROUTE_FORMAT_OPTIONS],
            },
            {
              name: "type",
              type: "select",
              label: "Тип доступа",
              required: true,
              options: [...ROUTE_ACCESS_OPTIONS],
              defaultValue: "free",
            },
            {
              name: "price",
              type: "number",
              label: "Цена (₽)",
              admin: {
                condition: (data) => data?.type === "paid",
                description: "Обязательна для платного маршрута при публикации.",
              },
            },
            {
              name: "description",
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
              name: "duration",
              type: "number",
              label: "Продолжительность (мин)",
            },
            {
              name: "distance",
              type: "number",
              label: "Дистанция (км)",
            },
            {
              name: "difficulty",
              type: "select",
              label: "Сложность",
              defaultValue: "medium",
              options: [...ROUTE_DIFFICULTY_OPTIONS],
            },
            {
              name: "cover",
              type: "upload",
              relationTo: "media",
              label: "Обложка (загрузка)",
            },
            {
              name: "cardPresentation",
              type: "json",
              label: "Оформление карточки",
              validate: validateCardPresentation,
              admin: { components: { Field: "./payload/components/CardPresentationField#default" } },
            },
            {
              name: "coverUrl",
              type: "text",
              label: "Обложка (URL)",
              admin: {
                description: "Альтернатива загрузке - прямая ссылка на изображение.",
              },
            },
            {
              name: "tags",
              type: "array",
              label: "Теги",
              fields: [{ name: "tag", type: "text", label: "Тег" }],
            },
            {
              name: "guide",
              type: "relationship",
              relationTo: "guides",
              label: "Гид-автор",
            },
          ],
        },
        {
          label: "Формат прохождения",
          fields: [
            {
              name: "isSelfGuided",
              type: "checkbox",
              label: "Можно пройти самостоятельно",
              defaultValue: true,
            },
            {
              name: "isGuidedAvailable",
              type: "checkbox",
              label: "Доступно с гидом",
              defaultValue: true,
            },
            {
              name: "isCorporateAvailable",
              type: "checkbox",
              label: "Подходит для корпоратива",
              defaultValue: false,
            },
            {
              name: "experienceType",
              type: "select",
              label: "Тип опыта (для фильтров)",
              options: [
                { label: "- не задан -", value: "" },
                { label: "Пеший", value: "walking" },
                { label: "Гастро", value: "gastro" },
                { label: "Авторский", value: "author" },
                { label: "Байкал рядом", value: "baikal" },
                { label: "Корпоратив", value: "corporate" },
                { label: "Первое знакомство", value: "first-visit" },
              ],
            },
            {
              name: "priceLabel",
              type: "text",
              label: "Подпись цены",
              admin: {
                description:
                  "Например: «Бесплатно» или «от 490 ₽». Если пусто - выводится автоматически.",
              },
            },
            {
              name: "bookingCta",
              type: "text",
              label: "Текст кнопки записи",
              admin: { description: "Например: «Пройти с Алёной»" },
            },
            {
              name: "bookingDescription",
              type: "textarea",
              label: "Описание для записи",
            },
          ],
        },
        {
          label: "Точки и карта",
          fields: [
            {
              name: "routeStopPicker",
              type: "ui",
              admin: { components: { Field: "./payload/components/RouteStopPicker#RouteStopPicker" } },
            },
            {
              name: "routePoints",
              type: "array",
              label: "Точки маршрута",
              admin: {
                initCollapsed: false,
                description:
                  "Для публикации нужна хотя бы одна точка с широтой и долготой. Перетаскивайте строки для порядка.",
              },
              fields: routePointFields,
            },
            {
              type: "collapsible",
              label: "Дополнительно: линия маршрута на карте",
              admin: { initCollapsed: true },
              fields: [
                {
                  name: "routeGeometryPanel",
                  type: "ui",
                  admin: {
                    components: {
                      Field: "./payload/components/RouteGeometryPanel#RouteGeometryPanel",
                    },
                  },
                },
                {
                  name: "routeGeometry",
                  type: "group",
                  label: "Данные геометрии",
                  admin: {
                    description:
                      "Активная линия для сайта: ручная → API → по точкам. Обычно достаточно панели выше.",
                  },
                  fields: [
                    {
                      name: "activeSource",
                      type: "select",
                      label: "Активный источник",
                      defaultValue: "fallback",
                      options: [
                        { label: "Ручная линия", value: "manual" },
                        { label: "Яндекс API", value: "yandex_api" },
                        { label: "По точкам (прямые)", value: "fallback" },
                        { label: "Только точки", value: "none" },
                      ],
                    },
                    {
                      name: "status",
                      type: "select",
                      label: "Статус линии",
                      defaultValue: "active",
                      options: [
                        { label: "Черновик", value: "draft" },
                        { label: "Активна", value: "active" },
                        { label: "Требует проверки", value: "needs_review" },
                        { label: "Ошибка", value: "error" },
                        { label: "В архиве", value: "archived" },
                      ],
                    },
                    {
                      name: "showRouteLine",
                      type: "checkbox",
                      label: "Показывать линию на карте",
                      defaultValue: true,
                    },
                    {
                      name: "routeLineColor",
                      type: "text",
                      label: "Цвет линии (hex)",
                      admin: { description: "Необязательно. Например: #0B3D5C" },
                    },
                    {
                      name: "manualGeometry",
                      type: "json",
                      label: "Ручная линия (GeoJSON LineString)",
                      admin: {
                        description:
                          "Для разработчика / продвинутого режима. Обычному владельцу достаточно точек и панели карты.",
                      },
                    },
                    {
                      name: "apiGeometry",
                      type: "json",
                      label: "Линия из API (GeoJSON LineString)",
                      admin: { readOnly: true },
                    },
                    {
                      name: "fallbackGeometry",
                      type: "json",
                      label: "Fallback по точкам",
                      admin: { readOnly: true },
                    },
                    {
                      name: "distanceMeters",
                      type: "number",
                      label: "Дистанция (м)",
                      admin: { readOnly: true },
                    },
                    {
                      name: "durationMinutesMin",
                      type: "number",
                      label: "Время мин (мин)",
                      admin: { readOnly: true },
                    },
                    {
                      name: "durationMinutesMax",
                      type: "number",
                      label: "Время макс (мин)",
                      admin: { readOnly: true },
                    },
                    {
                      name: "provider",
                      type: "text",
                      label: "Провайдер",
                      admin: { readOnly: true },
                    },
                    {
                      name: "providerRequestHash",
                      type: "text",
                      label: "Хэш запроса",
                      admin: { readOnly: true },
                    },
                    {
                      name: "providerRawResponse",
                      type: "json",
                      label: "Ответ API (служебное)",
                      admin: {
                        readOnly: true,
                        condition: () => false,
                      },
                    },
                    {
                      name: "pointsFingerprint",
                      type: "text",
                      label: "Отпечаток точек",
                      admin: { readOnly: true },
                    },
                    {
                      name: "geometryUpdatedAt",
                      type: "date",
                      label: "Геометрия обновлена",
                      admin: { readOnly: true },
                    },
                    {
                      name: "geometryReviewedAt",
                      type: "date",
                      label: "Проверено",
                      admin: { readOnly: true },
                    },
                    {
                      name: "lastError",
                      type: "textarea",
                      label: "Последняя ошибка",
                      admin: { readOnly: true },
                    },
                  ],
                },
              ],
            },
            {
              name: "geoLine",
              type: "json",
              label: "Активная линия для сайта (GeoJSON)",
              admin: {
                readOnly: true,
                description: "Синхронизируется автоматически из активного источника геометрии.",
              },
            },
          ],
        },
        {
          label: "Медиа и расписание",
          fields: [
            {
              name: "audioGuide",
              type: "upload",
              relationTo: "media",
              label: "Аудиогид (MP3)",
              admin: {
                description: "Показывается в карте, если файл загружен.",
              },
            },
            {
              name: "pdfGuide",
              type: "upload",
              relationTo: "media",
              label: "PDF-гид",
            },
            {
              name: "schedule",
              type: "array",
              label: "Расписание экскурсий",
              admin: {
                description: "Необязательно. Используется в боковой панели карты.",
              },
              fields: [
                { name: "date", type: "date", label: "Дата", required: true },
                { name: "time", type: "text", label: "Время (11:00)" },
                { name: "spotsTotal", type: "number", label: "Всего мест", defaultValue: 10 },
                { name: "spotsLeft", type: "number", label: "Осталось мест" },
                { name: "isOpen", type: "checkbox", label: "Запись открыта", defaultValue: true },
              ],
            },
            {
              name: "qrCodeUrl",
              type: "text",
              label: "QR-код (URL)",
            },
          ],
        },
        {
          label: "SEO и служебное",
          fields: [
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
            {
              name: "stripeProductId",
              type: "text",
              label: "Stripe Product ID (legacy)",
              admin: {
                hidden: true,
                description: "Не используется - lead-only продажи.",
              },
            },
          ],
        },
      ],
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
      required: true,
      defaultValue: "draft",
      options: [...CONTENT_STATUS_OPTIONS],
      admin: {
        position: "sidebar",
        description:
          "Для публикации: описание + минимум одна точка с координатами. Платный - ещё и цена.",
      },
    },
    {
      name: "isPaid",
      type: "checkbox",
      label: "Платный маршрут",
      admin: {
        readOnly: true,
        position: "sidebar",
        description: "Синхронизируется с типом доступа.",
      },
    },
    {
      name: "pointsCount",
      type: "number",
      label: "Количество точек",
      admin: {
        readOnly: true,
        position: "sidebar",
        description: "Вычисляется автоматически из опубликованных точек.",
      },
    },
  ],
};
