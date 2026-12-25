import type { GlobalConfig, Where } from "payload";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { adminFieldAccess, isOwnerOrDeveloper } from "../access";
import { ADMIN_GROUP } from "../admin-groups";
import { revalidateGlobalAfterChange } from "../hooks/revalidate";
import { GLOBAL_VERSIONS } from "../versioning";
import {
  HOME_COPY_DEFAULTS,
  HOME_SCENARIO_DEFAULTS,
  HOME_SCENARIO_DESTINATIONS,
  HOME_TOPIC_DEFAULTS,
} from "@/lib/home-content";
import { HOME_CTA_ITEMS } from "@/lib/home-ctas";
import { validatePublicHttpsUrl } from "@/lib/contact-display";

const approvedHomePhotoFilter: Where = {
  and: [
    { status: { equals: "published" } },
    { moderationStatus: { equals: "approved" } },
    { permissionConfirmed: { equals: true } },
    { rightsType: { not_equals: "unknown" } },
  ],
};

const homeTopicContentFields = (topic: typeof HOME_TOPIC_DEFAULTS.baikal | typeof HOME_TOPIC_DEFAULTS.club) => [
  { name: "title", type: "textarea" as const, label: "Название направления", defaultValue: topic.title },
  { name: "description", type: "textarea" as const, label: "Вводное описание", defaultValue: topic.description || undefined },
  { name: "body", type: "textarea" as const, label: "Основной текст", admin: { description: "Необязательно. Показывается отдельным абзацем; не добавляйте неподтверждённые предложения." } },
  {
    name: "photo",
    type: "relationship" as const,
    relationTo: "photos" as const,
    label: "Опубликованное фото с подтверждёнными правами",
    filterOptions: approvedHomePhotoFilter,
    admin: { description: "Показываются только опубликованные и одобренные фотографии с подтверждёнными правами." },
  },
  {
    name: "relatedArticles",
    type: "relationship" as const,
    relationTo: "articles" as const,
    hasMany: true,
    label: "Связанные опубликованные статьи",
    filterOptions: { and: [{ _status: { equals: "published" } }, { status: { equals: "published" } }] } as Where,
  },
  {
    name: "relatedRoutes",
    type: "relationship" as const,
    relationTo: "routes" as const,
    hasMany: true,
    label: "Связанные опубликованные маршруты",
    filterOptions: { status: { equals: "published" } } as Where,
  },
  {
    name: "relatedExcursions",
    type: "relationship" as const,
    relationTo: "excursions" as const,
    hasMany: true,
    label: "Связанные опубликованные экскурсии",
    filterOptions: { status: { equals: "published" } } as Where,
  },
  { name: "ctaLabel", type: "text" as const, label: "Подпись действия", defaultValue: topic.ctaLabel },
  { name: "visible", type: "checkbox" as const, label: "Показывать блок на главной", defaultValue: topic.visible },
];

const homeScenarioFields = HOME_SCENARIO_DEFAULTS.map((scenario) => ({
  name: scenario.id,
  type: "group" as const,
  label: scenario.title,
  fields: [
    { name: "title", type: "textarea" as const, label: "Название", defaultValue: scenario.title },
    { name: "description", type: "textarea" as const, label: "Описание", defaultValue: scenario.description },
    { name: "body", type: "textarea" as const, label: "Дополнительный текст", admin: { description: "Необязательно. Показывается в карточке сценария отдельным абзацем." } },
    { name: "ctaLabel", type: "text" as const, label: "Подпись действия", defaultValue: scenario.ctaLabel },
    {
      name: "destinationId",
      dbName: `site_settings_${scenario.id}_destination`,
      type: "select" as const,
      label: "Разрешённое целевое действие",
      defaultValue: scenario.destinationId,
      options: HOME_SCENARIO_DESTINATIONS.map(({ id, label }) => ({ label, value: id })),
      admin: { description: "Адреса принадлежат сайту и не редактируются здесь." },
    },
    {
      name: "photo",
      type: "relationship" as const,
      relationTo: "photos" as const,
      label: "Опубликованное фото",
      filterOptions: approvedHomePhotoFilter,
      admin: { description: "В публичной карточке показываются только одобренные фотографии с подтверждёнными правами." },
    },
    {
      name: "relatedArticles",
      type: "relationship" as const,
      relationTo: "articles" as const,
      hasMany: true,
      label: "Связанные опубликованные статьи",
      filterOptions: { and: [{ _status: { equals: "published" } }, { status: { equals: "published" } }] } as Where,
    },
    {
      name: "relatedRoutes",
      type: "relationship" as const,
      relationTo: "routes" as const,
      hasMany: true,
      label: "Связанные опубликованные маршруты",
      filterOptions: { status: { equals: "published" } } as Where,
    },
    {
      name: "relatedExcursions",
      type: "relationship" as const,
      relationTo: "excursions" as const,
      hasMany: true,
      label: "Связанные опубликованные экскурсии",
      filterOptions: { status: { equals: "published" } } as Where,
    },
    { name: "order", type: "number" as const, label: "Порядок", defaultValue: scenario.order, min: 0, max: 99 },
    { name: "visible", type: "checkbox" as const, label: "Показывать сценарий", defaultValue: true },
  ],
}));

const homeCtaFields = HOME_CTA_ITEMS.map((cta, index) => ({
  name: cta.key,
  type: "group" as const,
  label: cta.label,
  fields: [
    { name: "label", type: "text" as const, label: "Подпись кнопки", defaultValue: cta.label },
    { name: "order", type: "number" as const, label: "Порядок", defaultValue: index, min: 0, max: 99 },
    {
      name: "visible",
      type: "checkbox" as const,
      label: "Показывать действие",
      defaultValue: true,
      admin: { hidden: cta.key === "excursion" || cta.key === "program" },
    },
  ],
}));

export const SiteSettings: GlobalConfig = {
  slug: "site-settings",
  label: "Содержание сайта и контакты",
  admin: {
    group: ADMIN_GROUP.HOME,
    description:
      "Главная страница, профиль автора, контакты и SEO. Сохранение обновляет публичный сайт без нового развёртывания; предыдущие значения доступны в истории версий.",
  },
  versions: GLOBAL_VERSIONS,
  access: {
    read: () => true,
    update: isOwnerOrDeveloper,
    readVersions: isOwnerOrDeveloper,
  },
  hooks: {
    afterChange: [revalidateGlobalAfterChange],
  },
  fields: [
    { name:"homeFreshnessEnabled", type:"checkbox", label:"Показывать Новое на портале", defaultValue:false, admin:{description:"Включает блок только после проверки источников. Отключение сохраняет редакционные настройки."} },
    {
      type: "tabs",
      tabs: [
        {
          label: "Профиль и контакты",
          description: "То, что посетители видят в подвале, about и формах связи.",
          fields: [
            {
              name: "projectName",
              type: "text",
              label: "Название проекта",
              defaultValue: "Полезно про Иркутск",
            },
            {
              name: "projectDescriptor",
              type: "text",
              label: "Дескриптор бренда",
              defaultValue: "Авторский навигатор по городу от Алёны Ямщиковой",
            },
            {
              name: "legacyProjectName",
              type: "text",
              label: "Прежнее название (подвал)",
              defaultValue: "Иркпортал",
            },
            {
              name: "description",
              type: "textarea",
              label: "Описание проекта",
            },
            {
              name: "city",
              type: "text",
              label: "Город",
              defaultValue: "Иркутск",
            },
            {
              name: "authorName",
              type: "text",
              label: "Имя автора",
              defaultValue: "Алёна Ямщикова",
            },
            {
              name: "authorRole",
              type: "text",
              label: "Роль автора",
              defaultValue: "Автор навигатора и гид",
            },
            {
              name: "authorShortText",
              type: "textarea",
              label: "Короткий текст об авторе",
            },
            {
              name: "authorPhoto",
              type: "upload",
              relationTo: "media",
              label: "Фото автора",
            },
            {
              name: "contact",
              type: "group",
              label: "Контакты",
              fields: [
                { name: "phone", type: "text", label: "Телефон" },
                { name: "email", type: "email", label: "Email" },
                {
                  name: "telegram",
                  type: "text",
                  label: "Telegram",
                  defaultValue: "https://t.me/poleznoproirkutsk",
                  validate: validatePublicHttpsUrl,
                },
                { name: "max", type: "text", label: "MAX (мессенджер)", validate: validatePublicHttpsUrl },
                { name: "whatsapp", type: "text", label: "WhatsApp", validate: validatePublicHttpsUrl },
                { name: "vk", type: "text", label: "ВКонтакте", validate: validatePublicHttpsUrl },
                { name: "boosty", type: "text", label: "Boosty", validate: validatePublicHttpsUrl },
                { name: "youtube", type: "text", label: "YouTube", validate: validatePublicHttpsUrl },
                { name: "instagram", type: "text", label: "Instagram", validate: validatePublicHttpsUrl },
              ],
            },
            {
              name: "footerText",
              type: "textarea",
              label: "Текст в подвале",
            },
            {
              name: "footerTagline",
              type: "text",
              label: "Подзаголовок в подвале",
              defaultValue: "Авторский навигатор по Иркутску",
            },
            {
              name: "socialDisclaimerText",
              type: "textarea",
              label: "Дисклеймер соцсетей (Meta/Instagram)",
              defaultValue:
                "* Instagram принадлежит компании Meta, признанной экстремистской организацией и запрещённой в РФ.",
            },
          ],
        },
        {
          label: "Главная: первый экран",
          description: "Тексты первого экрана и кнопка шапки сайта. Фотография выбирается через опубликованную запись в разделе «Фотографии».",
          fields: [
            {
              name: "heroBadge",
              type: "text",
              label: "Hero - бейдж",
              defaultValue: "Авторский навигатор",
            },
            {
              name: "heroTitle",
              type: "textarea",
              label: "Заголовок первого экрана (предыдущий шаблон)",
              defaultValue: "Здесь про любовь к Иркутску",
              admin: { description: "В активной версии главной используйте «Редакция / Заголовки страниц / Главная». Старое значение сохранено для прежних шаблонов." },
            },
            {
              name: "heroSubtitle",
              type: "textarea",
              label: "Подзаголовок первого экрана (предыдущий шаблон)",
              defaultValue:
                "Всё, чтобы влюбиться в этот город с великой историей",
            },
            {
              name: "heroDescription",
              type: "textarea",
              label: "Описание первого экрана",
              defaultValue: HOME_COPY_DEFAULTS.heroDescription,
              admin: { description: "Дополнительное пояснение под заголовком и подзаголовком." },
            },
            {
              name: "mainCta",
              type: "group",
              label: "Кнопка в шапке сайта",
              fields: [
                {
                  name: "label",
                  type: "text",
                  label: "Текст кнопки",
                  defaultValue: "Смотреть маршруты",
                },
                {
                  name: "href",
                  type: "text",
                  label: "Служебный адрес",
                  defaultValue: "/map",
                  admin: { hidden: true },
                },
                { name: "description", type: "textarea", label: "Служебное описание", admin: { hidden: true } },
              ],
            },
            {
              name: "secondaryCta",
              type: "group",
              label: "Устаревшая кнопка (не используется)",
              admin: { hidden: true },
              fields: [
                {
                  name: "label",
                  type: "text",
                  label: "Текст кнопки",
                  defaultValue: "Подобрать мне прогулку",
                },
                {
                  name: "href",
                  type: "text",
                  label: "Ссылка",
                  defaultValue: "/contact",
                },
              ],
            },
            {
              name: "heroVideo",
              type: "upload",
              relationTo: "media",
              label: "Hero-видео (WebM)",
              admin: {
                description: "Необязательно. Если пусто - сайт работает без видео.",
              },
            },
            {
              name: "heroVideoPoster",
              type: "upload",
              relationTo: "media",
              label: "Постер Hero-видео",
            },
          ],
        },
        {
          label: "Главная: сценарии и блоки",
          description: "Тексты и видимость известных блоков. Адреса, типы заявок и аналитические события остаются защищёнными.",
          fields: [
            {
              name: "homeContent",
              type: "group",
              label: "Содержание главной страницы",
              fields: [
                {
                  name: "scenarios",
                  type: "group",
                  label: "Сценарии для посетителей",
                  admin: { description: "Для гостей и иркутян название, описание, дополнительный текст и связанные материалы также используются на страницах подборок. Если опубликованные материалы не выбраны, сайт показывает обычную подборку экскурсий." },
                  fields: [
                    { name: "eyebrow", type: "text", label: "Надзаголовок", defaultValue: HOME_COPY_DEFAULTS.scenariosEyebrow },
                    { name: "title", type: "textarea", label: "Заголовок блока", defaultValue: HOME_COPY_DEFAULTS.scenariosTitle },
                    ...homeScenarioFields,
                  ],
                },
                {
                  name: "sections",
                  type: "group",
                  label: "Тематические блоки главной",
                  fields: [
                    {
                      name: "trust",
                      type: "group",
                      label: "Отзывы и подход",
                      fields: [
                        { name: "reviewsTitle", type: "textarea", label: "Заголовок при наличии опубликованных отзывов", defaultValue: HOME_COPY_DEFAULTS.trustReviewsTitle },
                        { name: "approachTitle", type: "textarea", label: "Заголовок без опубликованных отзывов", defaultValue: HOME_COPY_DEFAULTS.trustApproachTitle },
                        {
                          name: "highlights",
                          type: "group",
                          label: "Пункты подхода",
                          fields: HOME_COPY_DEFAULTS.trustHighlights.map((item, index) => ({
                            name: `item${index + 1}`,
                            type: "text" as const,
                            label: `Пункт ${index + 1}`,
                            defaultValue: item,
                          })),
                        },
                      ],
                    },
                    {
                      name: "photos",
                      type: "group",
                      label: "Фотоархив",
                      fields: [
                        { name: "eyebrow", type: "text", label: "Надзаголовок", defaultValue: HOME_COPY_DEFAULTS.photosEyebrow },
                        { name: "title", type: "textarea", label: "Заголовок", defaultValue: HOME_COPY_DEFAULTS.photosTitle },
                        { name: "description", type: "textarea", label: "Описание", defaultValue: HOME_COPY_DEFAULTS.photosDescription },
                        { name: "ctaLabel", type: "text", label: "Подпись ссылки", defaultValue: HOME_COPY_DEFAULTS.photosCtaLabel },
                      ],
                    },
                    {
                      name: "places",
                      type: "relationship",
                      relationTo: "places",
                      hasMany: true,
                      label: "Достопримечательности на главной",
                      admin: { description: "Выбранные места станут публичными после сохранения настроек. Убирайте из списка неподготовленные места; статья для показа не требуется." },
                    },
                    {
                      name: "explore",
                      type: "group",
                      label: "Статьи и материалы",
                      fields: [
                        { name: "eyebrow", type: "text", label: "Надзаголовок", defaultValue: HOME_COPY_DEFAULTS.exploreEyebrow },
                        { name: "title", type: "textarea", label: "Заголовок", defaultValue: HOME_COPY_DEFAULTS.exploreTitle },
                        { name: "description", type: "textarea", label: "Описание", defaultValue: HOME_COPY_DEFAULTS.exploreDescription },
                        { name: "ctaLabel", type: "text", label: "Подпись ссылки", defaultValue: HOME_COPY_DEFAULTS.exploreCtaLabel },
                      ],
                    },
                    {
                      name: "souvenirs",
                      type: "group",
                      label: "Мерч и сувениры",
                      fields: [
                        { name: "eyebrow", type: "text", label: "Надзаголовок", defaultValue: HOME_COPY_DEFAULTS.souvenirsEyebrow },
                        { name: "title", type: "textarea", label: "Заголовок", defaultValue: HOME_COPY_DEFAULTS.souvenirsTitle },
                        { name: "description", type: "textarea", label: "Описание", defaultValue: HOME_COPY_DEFAULTS.souvenirsDescription },
                        { name: "ctaLabel", type: "text", label: "Подпись ссылки", defaultValue: HOME_COPY_DEFAULTS.souvenirsCtaLabel },
                      ],
                    },
                    {
                      name: "business",
                      type: "group",
                      label: "Программы для бизнеса",
                      fields: [
                        { name: "eyebrow", type: "text", label: "Надзаголовок", defaultValue: HOME_COPY_DEFAULTS.businessEyebrow },
                        { name: "title", type: "textarea", label: "Заголовок", defaultValue: HOME_COPY_DEFAULTS.businessTitle },
                        { name: "description", type: "textarea", label: "Описание", defaultValue: HOME_COPY_DEFAULTS.businessDescription },
                        { name: "ctaLabel", type: "text", label: "Подпись ссылки", defaultValue: HOME_COPY_DEFAULTS.businessCtaLabel },
                      ],
                    },
                    {
                      name: "baikal",
                      type: "group",
                      label: "Байкал из Иркутска",
                      admin: { description: "Тексты, подтверждённое изображение и связи с уже опубликованными материалами. Ссылка действия остаётся системной." },
                      fields: homeTopicContentFields(HOME_TOPIC_DEFAULTS.baikal),
                    },
                    {
                      name: "club",
                      type: "group",
                      label: "Клуб отчаянных краеведов",
                      admin: { description: "Блок скрыт, пока вы не подготовите содержание. Внешняя HTTPS-ссылка задаётся в разделе «Навигация сайта» и проверяется отдельно." },
                      fields: homeTopicContentFields(HOME_TOPIC_DEFAULTS.club),
                    },
                    {
                      name: "finalCta",
                      type: "group",
                      label: "Заключительный блок",
                      fields: [
                        { name: "eyebrow", type: "text", label: "Надзаголовок", defaultValue: HOME_COPY_DEFAULTS.finalEyebrow },
                        { name: "title", type: "textarea", label: "Заголовок", defaultValue: HOME_COPY_DEFAULTS.finalTitle },
                        { name: "description", type: "textarea", label: "Описание (если пусто, используется текст по наличию опубликованных маршрутов)", defaultValue: "" },
                      ],
                    },
                  ],
                },
                {
                  name: "ctaCopy",
                  type: "group",
                  label: "Пять кнопок первого и заключительного экранов",
                  admin: { description: "Подписи, порядок и видимость необязательных кнопок управляются здесь; адреса и аналитика общие для обоих блоков." },
                  fields: homeCtaFields,
                },
              ],
            },
          ],
        },
        {
          label: "О проекте и авторе",
          description: "Профиль автора и редакционный текст страницы «О проекте». Содержимое манифеста выводится через безопасный Lexical renderer.",
          fields: [
            {
              name: "aboutSeoTitle",
              type: "text",
              label: "SEO-заголовок страницы «О проекте»",
              defaultValue: "О проекте - манифест «Полезно про Иркутск»",
            },
            {
              name: "aboutSeoDescription",
              type: "textarea",
              label: "SEO-описание страницы «О проекте»",
              defaultValue: "История и философия «Полезно про Иркутск». Почему мы создаём авторский навигатор по Иркутску и Байкалу.",
            },
            {
              name: "manifesto",
              type: "richText",
              label: "Текст о проекте",
              editor: lexicalEditor({ features: ({ defaultFeatures }) => [...defaultFeatures] }),
              admin: { description: "Если поле заполнено, оно заменяет основной редакционный текст на странице /about. Изображения и ссылки сохраняются." },
            },
            {
              name: "aboutCopy",
              type: "group",
              label: "Заголовок и ценности проекта",
              fields: [
                { name: "quote", type: "text", label: "Ключевая фраза", defaultValue: "Иркутск - это город, который меняет тех, кто в нём остаётся" },
                ...[
                  { id: "depth", label: "Глубина вместо поверхности", text: "Мы не делаем «топ 10 мест». Мы рассказываем истории, которые меняют восприятие города." },
                  { id: "locality", label: "Локальность вместо брендинга", text: "Иркутск - это не Байкал и не сувенирные нерпы. Это живой город с культурой, историей и людьми." },
                  { id: "quality", label: "Качество вместо количества", text: "Меньше маршрутов, но каждый - выверен до последней точки. Меньше событий, но каждое - выбрано с любовью." },
                  { id: "community", label: "Сообщество вместо аудитории", text: "Мы строим сообщество людей, которым важен Иркутск. Туристов, которые станут друзьями города." },
                ].map((value, index) => ({
                  name: value.id,
                  type: "group" as const,
                  label: `Ценность ${index + 1}`,
                  fields: [
                    { name: "title", type: "textarea" as const, label: "Название", defaultValue: value.label },
                    { name: "text", type: "textarea" as const, label: "Описание", defaultValue: value.text },
                  ],
                })),
              ],
            },
          ],
        },
        {
          label: "Главная: показатели доверия",
          fields: [
            {
              name: "stats",
              type: "array",
              label: "Показатели на главной",
              fields: [
                { name: "value", type: "text", label: "Значение", required: true },
                { name: "label", type: "text", label: "Подпись", required: true },
              ],
            },
          ],
        },
        {
          label: "SEO и заявки",
          fields: [
            {
              name: "defaultSeo",
              type: "group",
              label: "SEO по умолчанию",
              fields: [
                {
                  name: "metaDescription",
                  type: "textarea",
                  label: "Meta description",
                },
                {
                  name: "ogImage",
                  type: "upload",
                  relationTo: "media",
                  label: "OG-изображение",
                },
              ],
            },
            {
              name: "leadSettings",
              type: "group",
              label: "Заявки и согласия",
              fields: [
                {
                  name: "consentText",
                  type: "textarea",
                  label: "Текст согласия на обработку данных",
                  defaultValue:
                    "Я согласен(на) на обработку персональных данных и понимаю, что со мной свяжутся по указанному контакту",
                },
                {
                  name: "consentVersion",
                  type: "text",
                  label: "Версия согласия",
                  defaultValue: "2026-06",
                },
                {
                  name: "privacyPolicyUrl",
                  type: "text",
                  label: "Ссылка на политику конфиденциальности",
                  defaultValue: "/privacy",
                },
                {
                  name: "primaryMessenger",
                  type: "select",
                  label: "Основной мессенджер",
                  defaultValue: "telegram",
                  options: [
                    { label: "Telegram", value: "telegram" },
                    { label: "MAX", value: "max" },
                    { label: "Email", value: "email" },
                  ],
                },
                {
                  name: "leadNotificationEnabled",
                  type: "checkbox",
                  label: "Email-уведомления о новых заявках",
                  defaultValue: true,
                },
                {
                  name: "leadNotificationEmail",
                  type: "email",
                  label: "Email для уведомлений о заявках",
                  access: {
                    read: adminFieldAccess,
                    update: adminFieldAccess,
                  },
                  admin: {
                    description:
                      "Не отдаётся в публичный REST. На сервере читается через Local API с overrideAccess.",
                  },
                },
                {
                  name: "contactCtaLabel",
                  type: "text",
                  label: "Текст кнопки «Связаться»",
                  defaultValue: "Связаться",
                },
              ],
            },
          ],
        },
        {
          label: "Служебное / legacy",
          description: "Старые дублирующие поля. Не трогайте без необходимости.",
          fields: [
            {
              name: "founderName",
              type: "text",
              label: "Имя основателя (legacy)",
              admin: {
                description: "Используется, если authorName не задан.",
              },
            },
            {
              name: "founderPhoto",
              type: "upload",
              relationTo: "media",
              label: "Фото основателя",
            },
            {
              name: "ogImage",
              type: "upload",
              relationTo: "media",
              label: "OG-изображение (legacy)",
              admin: {
                description: "Дублирует defaultSeo.ogImage - для совместимости.",
              },
            },
            {
              name: "metaDescription",
              type: "textarea",
              label: "Meta description (legacy)",
              admin: {
                description: "Дублирует defaultSeo.metaDescription.",
              },
            },
            {
              name: "socialLinks",
              type: "group",
              label: "Социальные сети (legacy)",
              admin: {
                description: "Дублирует contact - для обратной совместимости.",
              },
              fields: [
                {
                  name: "telegram",
                  type: "text",
                  label: "Telegram",
                  defaultValue: "https://t.me/poleznoproirkutsk",
                },
                { name: "instagram", type: "text", label: "Instagram" },
                { name: "vk", type: "text", label: "ВКонтакте" },
              ],
            },
          ],
        },
      ],
    },
  ],
};
