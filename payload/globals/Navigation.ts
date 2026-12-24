import type { GlobalConfig, Validate } from "payload";
import { isOwnerOrDeveloper } from "../access";
import { ADMIN_GROUP } from "../admin-groups";
import { revalidateGlobalAfterChange } from "../hooks/revalidate";
import { GLOBAL_VERSIONS } from "../versioning";
import {
  isAllowedNavigationExternalUrl,
  NAVIGATION_ITEMS,
  resolveNavigationEditorRows,
} from "@/lib/navigation-constants";

const validateExternalUrl: Validate<
  string,
  unknown,
  { itemId?: unknown }
> = (value, { siblingData }) =>
  isAllowedNavigationExternalUrl(
    String(siblingData?.itemId ?? ""),
    value,
  ) || "Укажите безопасную HTTPS-ссылку на утверждённый домен клуба.";

export const Navigation: GlobalConfig = {
  slug: "navigation",
  label: "Навигация сайта",
  admin: {
    group: ADMIN_GROUP.HOME,
    description:
      "Меню шапки и подвала. Можно менять подписи, порядок и раздел выпадающего меню для известных разделов; сами маршруты защищены кодовым списком.",
  },
  versions: GLOBAL_VERSIONS,
  access: {
    read: () => true,
    update: isOwnerOrDeveloper,
    readVersions: isOwnerOrDeveloper,
  },
  hooks: {
    afterRead: [({ doc }) => ({
      ...doc,
      mainNav: resolveNavigationEditorRows(doc?.mainNav),
    })],
    afterChange: [revalidateGlobalAfterChange],
  },
  fields: [
    {
      name: "mainNav",
      type: "array",
      label: "Пункты меню",
      admin: {
        description: "Порядок строк сохраняет порядок ссылок внутри выпадающих разделов. Структура шапки: Паспорт, Экскурсии, Мероприятия, Исследовать, Возможности, На память, Байкал.",
      },
      fields: [
        {
          name: "itemId",
          type: "select",
          label: "Раздел сайта",
          options: NAVIGATION_ITEMS.map(({ id, label }) => ({ label, value: id })),
          admin: { description: "Выберите существующий раздел. Внутренний адрес менять нельзя." },
        },
        {
          name: "placement",
          type: "select",
          label: "Где показывать",
          options: [
            { label: "Самостоятельный пункт (Паспорт / Экскурсии / Мероприятия / Байкал)", value: "main" },
            { label: "Исследовать", value: "explore" },
            { label: "Возможности", value: "opportunities" },
            { label: "На память", value: "keepsakes" },
            { label: "Ещё - совместимость со старой настройкой", value: "more" },
          ],
        },
        {
          name: "label",
          type: "text",
          label: "Подпись в меню",
          admin: { description: "Необязательно. Если оставить пустым, останется стандартная подпись." },
        },
        {
          name: "visible",
          type: "checkbox",
          label: "Показывать пункт",
          defaultValue: true,
          admin: { description: "Обязательные ссылки на Паспорт и О проекте остаются доступными." },
        },
        {
          name: "externalUrl",
          type: "text",
          label: "Внешний HTTPS-адрес клуба",
          admin: {
            condition: (_, siblingData) => siblingData?.itemId === "club",
            description: "Принимается только HTTPS-ссылка на тот же домен, что и действующая ссылка клуба.",
          },
          validate: validateExternalUrl,
        },
        {
          name: "href",
          type: "text",
          label: "Старый адрес (служебное поле)",
          admin: { hidden: true },
        },
      ],
    },
    {
      name: "ctaLabel",
      type: "text",
      label: "Старая подпись CTA (служебное поле)",
      admin: { hidden: true },
    },
    {
      name: "ctaHref",
      type: "text",
      label: "Старый адрес CTA (служебное поле)",
      admin: { hidden: true },
    },
  ],
};
