import { getPhotoLicenseHref } from "@/lib/photo-license";

export const HOME_SCENARIO_DEFAULTS = [
  {
    id: "guest",
    destinationId: "map",
    title: "Приехать в гости",
    description: "Маршруты и программа на 2–5 дней без штампов.",
    href: "/map",
    ctaLabel: "Смотреть маршруты",
    order: 0,
    visible: true,
  },
  {
    id: "local",
    destinationId: "explore",
    title: "Живу в Иркутске",
    description: "Дворы, гиды и места, которые пропускают в путеводителях.",
    href: "/explore",
    ctaLabel: "Исследовать",
    order: 1,
    visible: true,
  },
  {
    id: "team",
    destinationId: "business",
    title: "Для команды",
    description: "Корпоративы, делегации и программы под вашу задачу.",
    href: "/business",
    ctaLabel: "Обсудить программу",
    order: 2,
    visible: true,
  },
  {
    id: "learn",
    destinationId: "history",
    title: "Узнать город",
    description: "История, контекст и неочевидные факты об Иркутске.",
    href: "/explore/history",
    ctaLabel: "Читать",
    order: 3,
    visible: true,
  },
] as const;

export const HOME_SCENARIO_DESTINATIONS = [
  { id: "map", label: "Маршруты", href: "/map" },
  { id: "explore", label: "Материалы об Иркутске", href: "/explore" },
  { id: "history", label: "История Иркутска", href: "/explore/history" },
  { id: "business", label: "Программы для бизнеса", href: "/business" },
  { id: "passport", label: "Паспорт путешественника", href: "/passport" },
] as const;

export type HomeScenarioId = (typeof HOME_SCENARIO_DEFAULTS)[number]["id"];
export type HomeScenarioDestinationId =
  (typeof HOME_SCENARIO_DESTINATIONS)[number]["id"];

export type HomeScenarioPhoto = {
  url: string;
  alt: string;
  credit?: string;
  creditHref?: string;
  licenseText?: string;
  licenseHref?: string;
};

export type HomeScenarioRelatedMaterial = {
  href: string;
  title: string;
  type: "article" | "route" | "excursion";
};

export type HomeScenario = {
  id: HomeScenarioId;
  destinationId: HomeScenarioDestinationId;
  title: string;
  description: string;
  body?: string;
  href: string;
  ctaLabel: string;
  order: number;
  visible: boolean;
  photo?: HomeScenarioPhoto;
  relatedMaterials?: HomeScenarioRelatedMaterial[];
};

export type HomeTopic = {
  id: "baikal" | "club";
  title: string;
  description: string;
  body?: string;
  ctaLabel: string;
  visible: boolean;
  photo?: HomeScenarioPhoto;
  relatedMaterials: HomeScenarioRelatedMaterial[];
};

export const HOME_COPY_DEFAULTS = {
  heroDescription:
    "Паспорт путешественника и штампы, экскурсии и исторические мероприятия, обучение и консалтинг, корпоративные программы и даже идеи, как отметить день рождения.",
  scenariosEyebrow: "С чего начать",
  scenariosTitle: "Что вы хотите сделать?",
  trustReviewsTitle: "Отзывы гостей",
  trustApproachTitle: "Как устроен подход",
  trustHighlights: [
    "Маршруты без «топ-10» и сувенирных штампов",
    "Живые истории за фасадами деревянных домов",
    "Программы под даты, темп и состав группы",
    "Материалы о городе, которые остаются после визита",
  ],
  photosEyebrow: "Фотоархив",
  photosTitle: "Фото Иркутска",
  photosDescription:
    "Старые и современные снимки города: улицы, фасады, дворы и детали, по которым видно, как менялся Иркутск.",
  photosCtaLabel: "Смотреть фото",
  exploreEyebrow: "Исследовать Иркутск",
  exploreTitle: "Истории, с которых начинается желание увидеть город",
  exploreDescription:
    "Редакторские материалы о местах, эпохах и повседневности - без туристических штампов.",
  exploreCtaLabel: "Исследовать Иркутск",
  souvenirsEyebrow: "Сувениры",
  souvenirsTitle: "Вещи и открытки с Иркутском",
  souvenirsDescription:
    "Мерч «Полезно про Иркутск» и работы местных мастеров - карты, постеры и мини-гиды. Заказ по заявке, без оплаты на сайте.",
  souvenirsCtaLabel: "В каталог",
  businessEyebrow: "B2B",
  businessTitle: "Для бизнеса",
  businessDescription:
    "Программы для отелей, ресторанов, турпроектов и делегаций - с авторским взглядом на Иркутск.",
  businessCtaLabel: "Подробнее",
  baikalTitle: "Байкал из Иркутска",
  baikalDescription:
    "Обсудим поездку на Байкал как часть вашей индивидуальной программы.",
  baikalCtaLabel: "Составить индивидуальную программу",
  finalEyebrow: "Следующий шаг",
  finalTitle: "Готовы гулять и узнавать город?",
  finalDescription: "",
  finalCatalogDescription:
    "Выберите маршрут или напишите - соберём программу под ваши даты.",
  finalCatalogEmptyDescription:
    "Можно начать с материалов о городе или сразу написать - соберём программу под ваши даты.",
} as const;

export const HOME_TOPIC_DEFAULTS = {
  baikal: {
    id: "baikal",
    title: HOME_COPY_DEFAULTS.baikalTitle,
    description: HOME_COPY_DEFAULTS.baikalDescription,
    ctaLabel: HOME_COPY_DEFAULTS.baikalCtaLabel,
    visible: true,
  },
  club: {
    id: "club",
    title: "Клуб отчаянных краеведов",
    description: "",
    ctaLabel: "Узнать о клубе",
    visible: false,
  },
} as const;

export const ABOUT_COPY_DEFAULTS = {
  quote: "Иркутск - это город, который меняет тех, кто в нём остаётся",
  values: [
    {
      id: "depth",
      title: "Глубина вместо поверхности",
      text: "Мы не делаем «топ 10 мест». Мы рассказываем истории, которые меняют восприятие города.",
    },
    {
      id: "locality",
      title: "Локальность вместо брендинга",
      text: "Иркутск - это не Байкал и не сувенирные нерпы. Это живой город с культурой, историей и людьми.",
    },
    {
      id: "quality",
      title: "Качество вместо количества",
      text: "Меньше маршрутов, но каждый - выверен до последней точки. Меньше событий, но каждое - выбрано с любовью.",
    },
    {
      id: "community",
      title: "Сообщество вместо аудитории",
      text: "Мы строим сообщество людей, которым важен Иркутск. Туристов, которые станут друзьями города.",
    },
  ],
} as const;

export type AboutValue = { id: string; title: string; text: string };

export type AboutCopy = {
  quote: string;
  values: AboutValue[];
};

export function resolveAboutCopy(value: unknown): AboutCopy {
  const source = isRecord(value) ? value : {};
  const values = ABOUT_COPY_DEFAULTS.values.map((fallback) => {
    const rawValue = source[fallback.id];
    const raw = isRecord(rawValue) ? rawValue : {};
    return {
      id: fallback.id,
      title: text(raw.title, fallback.title),
      text: text(raw.text, fallback.text),
    };
  });
  return {
    quote: text(source.quote, ABOUT_COPY_DEFAULTS.quote),
    values,
  };
}

export type HomeCopy = {
  heroDescription: string;
  scenariosEyebrow: string;
  scenariosTitle: string;
  trustReviewsTitle: string;
  trustApproachTitle: string;
  trustHighlights: string[];
  photosEyebrow: string;
  photosTitle: string;
  photosDescription: string;
  photosCtaLabel: string;
  exploreEyebrow: string;
  exploreTitle: string;
  exploreDescription: string;
  exploreCtaLabel: string;
  souvenirsEyebrow: string;
  souvenirsTitle: string;
  souvenirsDescription: string;
  souvenirsCtaLabel: string;
  businessEyebrow: string;
  businessTitle: string;
  businessDescription: string;
  businessCtaLabel: string;
  baikalTitle: string;
  baikalDescription: string;
  baikalCtaLabel: string;
  finalEyebrow: string;
  finalTitle: string;
  finalDescription: string;
  finalCatalogDescription: string;
  finalCatalogEmptyDescription: string;
};

export type HomeScenarioOverrides = Partial<
  Record<
    HomeScenarioId,
    Partial<Pick<HomeScenario, "title" | "description" | "ctaLabel" | "order" | "visible">>
  >
>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function text(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function finiteOrder(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function safeMediaUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const url = value.trim();
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && !parsed.username && !parsed.password
      ? parsed.toString()
      : undefined;
  } catch {
    return undefined;
  }
}

function resolveScenarioPhoto(value: unknown): HomeScenarioPhoto | undefined {
  if (!isRecord(value) || value.status !== "published" ||
      value.moderationStatus !== "approved" || value.permissionConfirmed !== true ||
      value.rightsType === "unknown") return undefined;
  const image = isRecord(value.image) ? value.image : {};
  const sizes = isRecord(image.sizes) ? image.sizes : {};
  const hero = isRecord(sizes.hero) ? sizes.hero : {};
  const card = isRecord(sizes.card) ? sizes.card : {};
  const url = safeMediaUrl(hero.url) || safeMediaUrl(card.url) || safeMediaUrl(image.url);
  if (!url) return undefined;
  const title = text(value.title, "Фото Иркутска");
  const place = [value.street, value.place].filter((part): part is string => typeof part === "string" && Boolean(part.trim())).join(", ");
  const alt = text(value.imageAlt, [title, place].filter(Boolean).join(", "));
  const credit = typeof value.authorName === "string" && value.authorName.trim()
    ? value.authorName.trim()
    : typeof value.sourceName === "string" && value.sourceName.trim()
      ? value.sourceName.trim()
    : undefined;
  const creditHref = safeMediaUrl(value.sourceUrl);
  const licenseText = typeof value.licenseText === "string" && value.licenseText.trim()
    ? value.licenseText.trim()
    : undefined;
  return {
    url,
    alt,
    credit,
    creditHref,
    licenseText,
    licenseHref: getPhotoLicenseHref(licenseText),
  };
}

function resolveRelatedMaterials(
  value: unknown,
  type: HomeScenarioRelatedMaterial["type"],
): HomeScenarioRelatedMaterial[] {
  if (!Array.isArray(value)) return [];
  const routePrefix = {
    article: "/explore/",
    route: "/map/",
    excursion: "/excursions/",
  }[type];
  return value.flatMap((item) => {
    if (!isRecord(item) || item.status !== "published") return [];
    if (type === "article" && item._status !== "published") return [];
    if (typeof item.slug !== "string" || !item.slug.trim()) return [];
    const title = text(item.title, "");
    if (!title) return [];
    return [{
      href: `${routePrefix}${encodeURIComponent(item.slug.trim())}`,
      title,
      type,
    }];
  });
}

function resolveHomeTopic(
  id: HomeTopic["id"],
  value: unknown,
): HomeTopic {
  const raw = isRecord(value) ? value : {};
  const fallback = HOME_TOPIC_DEFAULTS[id];
  return {
    id,
    title: text(raw.title, fallback.title),
    description: text(raw.description, fallback.description),
    body: typeof raw.body === "string" && raw.body.trim()
      ? raw.body.trim()
      : undefined,
    ctaLabel: text(raw.ctaLabel, fallback.ctaLabel),
    visible: raw.visible === true || (raw.visible !== false && fallback.visible),
    photo: resolveScenarioPhoto(raw.photo),
    relatedMaterials: [
      ...resolveRelatedMaterials(raw.relatedArticles, "article"),
      ...resolveRelatedMaterials(raw.relatedRoutes, "route"),
      ...resolveRelatedMaterials(raw.relatedExcursions, "excursion"),
    ],
  };
}

export function resolveHomeTopics(value: unknown): Record<HomeTopic["id"], HomeTopic> {
  const sections = isRecord(value) ? value : {};
  return {
    baikal: resolveHomeTopic("baikal", sections.baikal),
    club: resolveHomeTopic("club", sections.club),
  };
}

export function resolveHomeScenarios(value: unknown): HomeScenario[] {
  const overrides = isRecord(value) ? value : {};
  return HOME_SCENARIO_DEFAULTS
    .map((scenario) => {
      const rawValue = overrides[scenario.id];
      const raw = isRecord(rawValue) ? rawValue : {};
      const selectedDestination = HOME_SCENARIO_DESTINATIONS.find(
        (destination) => destination.id === raw.destinationId,
      );
      const defaultDestination = HOME_SCENARIO_DESTINATIONS.find(
        (destination) => destination.id === scenario.destinationId,
      )!;
      const destination = selectedDestination ?? defaultDestination;
      return {
        ...scenario,
        destinationId: destination.id,
        href: destination.href,
        title: text(raw.title, scenario.title),
        description: text(raw.description, scenario.description),
        body: typeof raw.body === "string" ? raw.body.trim() : undefined,
        ctaLabel: text(raw.ctaLabel, scenario.ctaLabel),
        order: finiteOrder(raw.order, scenario.order),
        visible: raw.visible !== false,
        photo: resolveScenarioPhoto(raw.photo),
        relatedMaterials: [
          ...resolveRelatedMaterials(raw.relatedArticles, "article"),
          ...resolveRelatedMaterials(raw.relatedRoutes, "route"),
          ...resolveRelatedMaterials(raw.relatedExcursions, "excursion"),
        ],
      };
    })
    .filter((scenario) => scenario.visible)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

export function resolveHomeCopy(value: unknown): HomeCopy {
  const source = isRecord(value) ? value : {};
  const rawHighlights = source.trustHighlights;
  const highlights = isRecord(rawHighlights) ? rawHighlights : {};
  const copy = { ...HOME_COPY_DEFAULTS };
  return {
    ...copy,
    heroDescription: text(source.heroDescription, copy.heroDescription),
    scenariosEyebrow: text(source.scenariosEyebrow, copy.scenariosEyebrow),
    scenariosTitle: source.scenariosTitle === "Что вы хотите сделать"
      ? copy.scenariosTitle
      : text(source.scenariosTitle, copy.scenariosTitle),
    trustReviewsTitle: text(source.trustReviewsTitle, copy.trustReviewsTitle),
    trustApproachTitle: text(source.trustApproachTitle, copy.trustApproachTitle),
    trustHighlights: [0, 1, 2, 3].map((index) =>
      text(highlights[`item${index + 1}`], copy.trustHighlights[index] ?? ""),
    ),
    photosEyebrow: text(source.photosEyebrow, copy.photosEyebrow),
    photosTitle: text(source.photosTitle, copy.photosTitle),
    photosDescription: text(source.photosDescription, copy.photosDescription),
    photosCtaLabel: text(source.photosCtaLabel, copy.photosCtaLabel),
    exploreEyebrow: text(source.exploreEyebrow, copy.exploreEyebrow),
    exploreTitle: text(source.exploreTitle, copy.exploreTitle),
    exploreDescription: text(source.exploreDescription, copy.exploreDescription),
    exploreCtaLabel: text(source.exploreCtaLabel, copy.exploreCtaLabel),
    souvenirsEyebrow: text(source.souvenirsEyebrow, copy.souvenirsEyebrow),
    souvenirsTitle: text(source.souvenirsTitle, copy.souvenirsTitle),
    souvenirsDescription: text(source.souvenirsDescription, copy.souvenirsDescription),
    souvenirsCtaLabel: text(source.souvenirsCtaLabel, copy.souvenirsCtaLabel),
    businessEyebrow: text(source.businessEyebrow, copy.businessEyebrow),
    businessTitle: text(source.businessTitle, copy.businessTitle),
    businessDescription: text(source.businessDescription, copy.businessDescription),
    businessCtaLabel: text(source.businessCtaLabel, copy.businessCtaLabel),
    baikalTitle: text(source.baikalTitle, copy.baikalTitle),
    baikalDescription: text(source.baikalDescription, copy.baikalDescription),
    baikalCtaLabel: text(source.baikalCtaLabel, copy.baikalCtaLabel),
    finalEyebrow: text(source.finalEyebrow, copy.finalEyebrow),
    finalTitle: text(source.finalTitle, copy.finalTitle),
    finalDescription: text(source.finalDescription, copy.finalDescription),
    finalCatalogDescription: text(source.finalCatalogDescription, copy.finalCatalogDescription),
    finalCatalogEmptyDescription: text(source.finalCatalogEmptyDescription, copy.finalCatalogEmptyDescription),
  };
}
