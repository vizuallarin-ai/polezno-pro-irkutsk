"use client";
import { headingByDefault } from "@/lib/public-headings";
import { ManagedText } from "@/components/cms/managed-text";
import { formatRussianText } from "@/lib/typography/russian";


import Link from "next/link";
import { MapPin, Compass, Camera, Sparkles, Gift, Users } from "lucide-react";
import { CTA, assistWalkHref, buildContactHref } from "@/lib/cta-constants";
import { trackAnalyticsEvent } from "@/lib/analytics-events";

type PrelaunchSurface =
  | "map"
  | "excursions"
  | "souvenirs"
  | "ar"
  | "photos"
  | "guides"
  | "events"
  | "club";

const COPY: Record<
  PrelaunchSurface,
  {
    title: string;
    body: string;
    formats?: string[];
    primary: "assist" | "discovery" | "contact" | "explore";
    secondary?: "assist" | "discovery" | "explore" | "contact";
  }
> = {
  map: {
    title: "Увидеть Иркутск пешком",
    body: "Подберём прогулку по вашим интересам: исторический центр, деревянная архитектура, городские истории и детали. Можно гулять самостоятельно или вместе с Алёной.",
    formats: [
      "Самостоятельные маршруты",
      "Прогулки с Алёной",
      "Короткие и дневные форматы",
    ],
    primary: "assist",
    secondary: "explore",
  },
  excursions: {
    title: "Прогулки с Алёной",
    body: "Авторские экскурсии появятся в каталоге после редакционной подготовки. Пока можно написать - подберём формат под ваш день и компанию.",
    formats: ["Пешие форматы", "Под даты визита", "Для небольшой компании"],
    primary: "assist",
    secondary: "explore",
  },
  souvenirs: {
    title: "Локальные вещи с историей города",
    body: "Расскажем о сувенирах и работах иркутских мастеров. Напишите нам, чтобы узнать подробности.",
    formats: ["Открытки и карты", "Работы мастеров", "Связь с маршрутами"],
    primary: "contact",
  },
  ar: {
    title: "Открытки, которые продолжаются в цифровом формате",
    body: "Открытки соединяют изображение города с цифровой историей места. Чтобы узнать подробности, напишите нам.",
    formats: ["Печатная открытка", "QR-код", "История места"],
    primary: "contact",
    secondary: "discovery",
  },
  photos: {
    title: "Архив визуальной истории Иркутска",
    body: "Старые и современные кадры, улицы и места, связанные с маршрутами и историями города.",
    formats: ["Архивные фото", "Современные кадры", "Улицы и места"],
    primary: "explore",
    secondary: "assist",
  },
  guides: {
    title: "Кто проводит прогулки",
    body: "Автор проекта - Алёна Ямщикова. Напишите нам, чтобы узнать о прогулках и гидах.",
    formats: ["Профиль", "Форматы", "Как записаться"],
    primary: "assist",
    secondary: "contact",
  },
  events: {
    title: "События города в одном месте",
    body: "Календарь фестивалей, выставок и городских встреч появится здесь. Пока ближайших дат нет - можно следить за анонсами в Telegram или написать, если хотите предложить событие.",
    formats: ["Фестивали", "Выставки", "Городские встречи"],
    primary: "contact",
    secondary: "explore",
  },
  club: {
    title: "Клуб вокруг Иркутска",
    body: "Закрытые материалы, маршруты и разговоры о городе - на Boosty.",
    formats: ["Закрытые маршруты", "Материалы", "Сообщество"],
    primary: "contact",
    secondary: "discovery",
  },
};

function IconFor({ surface }: { surface: PrelaunchSurface }) {
  const props = { size: 28, "aria-hidden": true as const };
  switch (surface) {
    case "map":
    case "excursions":
      return <MapPin {...props} />;
    case "photos":
      return <Camera {...props} />;
    case "ar":
      return <Sparkles {...props} />;
    case "souvenirs":
      return <Gift {...props} />;
    case "guides":
    case "club":
    case "events":
      return <Users {...props} />;
    default:
      return <Compass {...props} />;
  }
}

interface PrelaunchStateProps {
  surface: PrelaunchSurface;
  className?: string;
  compact?: boolean;
  headingLevel?: "h2" | "h3";
}

export function PrelaunchState({
  surface,
  className,
  compact = false,
  headingLevel = "h2",
}: PrelaunchStateProps) {
  const copy = COPY[surface];
  const assistHref = assistWalkHref(`prelaunch-${surface}`);
  const contactHref = buildContactHref({
    intent:
      surface === "events" ? "event" : surface === "souvenirs"
        ? "souvenir"
        : surface === "ar"
          ? "ar"
          : surface === "photos"
            ? "photo"
            : "walk",
    sourceBlock: `prelaunch-${surface}`,
  });

  const primaryHref =
    copy.primary === "discovery"
      ? CTA.discovery.href
      : copy.primary === "explore"
        ? CTA.mapExplore.href
        : copy.primary === "assist"
          ? assistHref
          : contactHref;

  const primaryLabel =
    copy.primary === "discovery"
      ? CTA.discovery.label
      : copy.primary === "explore"
        ? CTA.mapExplore.label
        : copy.primary === "assist"
          ? CTA.assist.label
          : surface === "souvenirs" ? CTA.souvenirPrelaunch.label : CTA.prelaunchContact.label;

  return (
    <div
      className={["sh-feedback-panel", className ??
        `flex flex-col items-center justify-center text-center border border-border bg-card ${
          compact ? "py-12 px-6" : "py-16 lg:py-20 px-6"
        }`
      ].join(" ")}
      role="status"
    >
      <div className="mb-4 text-muted-foreground">
        <IconFor surface={surface} />
      </div>
      {headingLevel === "h3" ? (
        <h3 className="type-h3 text-foreground mb-3 max-w-xl text-balance">
          <ManagedText field={headingByDefault("prelaunch", "heading", copy.title)} fallback={copy.title} />
        </h3>
      ) : (
        <h2 className="type-h2 text-foreground mb-3 max-w-xl text-balance">
          <ManagedText field={headingByDefault("prelaunch", "heading", copy.title)} fallback={copy.title} />
        </h2>
      )}
      <p className="type-body-sm text-muted-foreground max-w-lg mb-6">
        <ManagedText field={headingByDefault("prelaunch", "subtitle", copy.body)} fallback={copy.body} />
      </p>
      {copy.formats && copy.formats.length > 0 && !compact && (
        <ul className="flex flex-wrap justify-center gap-2 mb-8 max-w-lg">
          {copy.formats.map((item) => (
            <li
              key={item}
              className="sh-status-chip type-meta rounded-[var(--sh-radius-control)] border border-border bg-background px-3 py-1.5 text-muted-foreground"
            >
              {formatRussianText(item)}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-col sm:flex-row gap-3">
        <Link
          href={primaryHref}
          onClick={() =>
            trackAnalyticsEvent("hero_cta_click", {
              sourceBlock: `prelaunch-${surface}`,
              cta: primaryLabel,
            })
          }
          className="cta-label cta-label-wrap-sm inline-flex h-11 min-h-[44px] items-center justify-center bg-foreground text-primary-foreground px-6 type-button hover:bg-foreground/90 transition-colors duration-200"
        >
          {primaryLabel}
        </Link>
        {copy.secondary === "explore" && (
          <Link
            href={CTA.mapExplore.href}
            className="cta-label cta-label-wrap-sm inline-flex h-11 min-h-[44px] items-center justify-center rounded-[var(--sh-radius-control)] border border-border px-6 type-button text-foreground hover:bg-muted transition-colors duration-200"
          >
            {CTA.mapExplore.label}
          </Link>
        )}
        {copy.secondary === "discovery" && (
          <Link
            href={CTA.discovery.href}
            className="cta-label cta-label-wrap-sm inline-flex h-11 min-h-[44px] items-center justify-center rounded-[var(--sh-radius-control)] border border-border px-6 type-button text-foreground hover:bg-muted transition-colors duration-200"
          >
            {CTA.discovery.label}
          </Link>
        )}
        {copy.secondary === "assist" && (
          <Link
            href={assistHref}
            className="cta-label cta-label-wrap-sm inline-flex h-11 min-h-[44px] items-center justify-center rounded-[var(--sh-radius-control)] border border-border px-6 type-button text-foreground hover:bg-muted transition-colors duration-200"
          >
            {CTA.assist.label}
          </Link>
        )}
        {copy.secondary === "contact" && copy.primary !== "contact" && (
          <Link
            href={contactHref}
            className="cta-label cta-label-wrap-sm inline-flex h-11 min-h-[44px] items-center justify-center rounded-[var(--sh-radius-control)] border border-border px-6 type-button text-foreground hover:bg-muted transition-colors duration-200"
          >
            {CTA.prelaunchContact.label}
          </Link>
        )}
      </div>
    </div>
  );
}
