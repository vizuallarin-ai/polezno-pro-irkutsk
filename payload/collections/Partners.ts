import type { CollectionConfig } from "payload";
import { adminPanelAccess, contentCrud, canHardDelete, staffOnlyRead } from "../access";
import { ADMIN_GROUP } from "../admin-groups";
import { CONTENT_STATUS_OPTIONS } from "../constants";
import { CONTENT_VERSIONS } from "../versioning";

/** Staff-managed partner collection; only published records are projected publicly. */
export const Partners: CollectionConfig = {
  slug: "partners",
  labels: { singular: "Партнёр паспорта", plural: "Партнёры паспорта" },
  admin: {
    useAsTitle: "name", group: ADMIN_GROUP.COMMERCIAL,
    defaultColumns: ["name", "category", "status", "updatedAt"],
    description: "Каталог «Где поставить печать». Опубликованные партнёры видны на сайте, черновики доступны только сотрудникам. Добавляйте согласованные сведения.",
    preview: () => `${process.env.NEXT_PUBLIC_SERVER_URL}/passport-preview#partners`,
  },
  access: { admin: adminPanelAccess, read: staffOnlyRead, create: contentCrud, update: contentCrud, delete: canHardDelete },
  versions: CONTENT_VERSIONS,
  fields: [
    { name: "name", type: "text", label: "Партнёр / название", required: true },
    { name: "logo", type: "upload", relationTo: "media", label: "Логотип" },
    { name: "url", type: "text", label: "Сайт или контакт" },
    { name: "order", type: "number", label: "Порядок", defaultValue: 0, admin: { position: "sidebar" } },
    { name: "status", type: "select", label: "Статус", required: true, defaultValue: "draft", options: [...CONTENT_STATUS_OPTIONS], admin: { position: "sidebar" } },
    { name: "category", type: "relationship", relationTo: "passport-categories", label: "Категория" },
    { name: "description", type: "textarea", label: "Сфера деятельности / краткое описание" },
    { name: "address", type: "text", label: "Адрес", admin: { description: "Укажите проверенный адрес организации. Для мобильного партнёра оставьте пустым." } },
    { type: "row", fields: [
      { name: "adult", type: "checkbox", label: "Взрослый паспорт", defaultValue: false },
      { name: "child", type: "checkbox", label: "Детский паспорт", defaultValue: false },
    ] },
    { name: "stampImage", type: "upload", relationTo: "media", label: "Изображение печати", admin: { description: "Загрузите изображение реальной печати, если оно согласовано для публикации." } },
    { name: "stampLocation", type: "text", label: "Место получения печати / мобильное расположение", admin: { description: "Уточнение внутри организации или описание мобильного партнёра, без вымышленного адреса." } },
    { name: "openingHours", type: "text", label: "Часы работы точки", admin: { description: "Укажите подтверждённый обычный график. В праздники часы работы уточняйте отдельно." } },
    { name: "latitude", type: "number", min: -90, max: 90, label: "Широта точки" },
    { name: "longitude", type: "number", min: -180, max: 180, label: "Долгота точки", admin: { description: "Заполните обе координаты только если точное местоположение подтверждено." } },
    { name: "stampConditions", type: "textarea", label: "Какие печати можно поставить и условия", admin: { description: "Укажите точные названия печатей, каждое с новой строки, затем условия. Для двух музейных остановок маршрута первая строка должна быть «Печать Дома Волконских» или «Печать Дома Трубецких» соответственно. Изменение названия партнёра, адреса или этой строки может убрать отметку с маршрута; проверьте связь после сохранения. Неизвестные условия отметьте явно." } },
    { name: "benefits", type: "textarea", label: "Преимущества по паспорту", admin: { description: "Укажите согласованное преимущество, «Уточняется» при ожидании условий или «–» если преимуществ нет." } },
    { name: "benefitConditions", type: "textarea", label: "Условия получения преимуществ" },
  ],
};
