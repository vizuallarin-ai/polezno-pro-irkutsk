import { formatEventPrice } from "@/lib/events/editorial";
import { headingByDefault } from "@/lib/public-headings";
import { ManagedText } from "@/components/cms/managed-text";
import { sectionMetadata } from "@/lib/seo-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { getSiteSettings } from "@/lib/site-settings";
import { ContactForm } from "@/components/forms/contact-form";
import { MessengerLinks } from "@/components/contact/messenger-links";
import { CTA } from "@/lib/cta-constants";
import { isEventRegistrationSource } from "@/lib/events/registration";
import { readEventRegistration } from "@/lib/events/registration-server";
import type { RequestType } from "@/lib/leads-constants";
import { draftMode } from "next/headers";
import { getExcursionBySlug } from "@/lib/excursions";

export const metadata: Metadata = sectionMetadata("/contact", {
  title: "Контакты - подобрать прогулку",
  description:
    "Напишите Алёне Ямщиковой: подберём самостоятельный маршрут или формат с Алёной. Для корпоративных программ - отдельный раздел «Для бизнеса».",
  alternates: { canonical: "/contact" },
});

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(v: string | string[] | undefined): string | undefined {
  if (Array.isArray(v)) return v[0];
  return v;
}

function resolveContactChrome(input: {
  sourceBlock?: string;
  intent?: string;
  productType?: string;
  slug?: string;
  articleSlug?: string;
  passportVersion?: string;
}): {
  eyebrow: string;
  title: string;
  description: string;
  requestType: RequestType;
  submitLabel: string;
  showDate: boolean;
  showPeople: boolean;
  showFormat: boolean;
} {
  const { intent, productType, articleSlug, passportVersion, sourceBlock } = input;

  if (intent === "event" && isEventRegistrationSource(sourceBlock)) {
    return {
      eyebrow: "Запись на мероприятие",
      title: "Записаться",
      description: "Оставьте контакт и количество участников. Алёна подтвердит возможность участия.",
      requestType: "event_interest",
      submitLabel: "Отправить заявку на запись",
      showDate: false,
      showPeople: true,
      showFormat: false,
    };
  }

  if (intent === "event") {
    return {
      eyebrow: "Мероприятия",
      title: "Обсудить мероприятие",
      description: "Задайте вопрос о встрече или предложите событие в Иркутске.",
      requestType: "event_interest",
      submitLabel: "Написать о мероприятии",
      showDate: true,
      showPeople: true,
      showFormat: false,
    };
  }

  if (intent === "baikal") {
    return {
      eyebrow: "Байкал из Иркутска",
      title: "Обсудить поездку на Байкал",
      description: "Укажите удобные даты, сколько вас будет и что вы хотите увидеть. Алёна свяжется с вами, чтобы обсудить программу.",
      requestType: "route_request",
      submitLabel: "Обсудить поездку",
      showDate: true,
      showPeople: true,
      showFormat: false,
    };
  }

  if (intent === "passport") {
    const versionLabel = passportVersion === "child" ? "детском" : "взрослом";
    return {
      eyebrow: "Паспорт путешественника",
      title: sourceBlock === "passport-stamps" ? "Уточнить, где поставить печать" : "Узнать о приобретении паспорта",
      description: sourceBlock === "passport-stamps" ? `Оставьте контакт, чтобы уточнить у Алёны, где поставить печать в ${versionLabel} паспорте путешественника.` : `Оставьте контакт и расскажите, что хотите узнать о ${versionLabel} паспорте путешественника. Алёна ответит лично; цены и наличие уточняются у неё.`,
      requestType: "product_question",
      submitLabel: "Спросить о паспорте",
      showDate: false,
      showPeople: false,
      showFormat: false,
    };
  }

  if (productType === "excursion" || intent === "excursion") {
    return {
      eyebrow: CTA.guided.label,
      title: "Пройти с Алёной",
      description:
        "Оставьте имя и контакт - маршрут уже понятен из запроса. При желании уточните даты и компанию.",
      requestType: "guided_route",
      submitLabel: CTA.guided.label,
      showDate: true,
      showPeople: true,
      showFormat: false,
    };
  }

  if (productType === "route" || intent === "route") {
    return {
      eyebrow: CTA.guided.label,
      title: "Пройти этот маршрут с Алёной",
      description:
        "Контекст маршрута уже сохранён. Нужны только имя и способ связи - детали можно уточнить ниже.",
      requestType: "guided_route",
      submitLabel: CTA.guided.label,
      showDate: true,
      showPeople: true,
      showFormat: true,
    };
  }

  if (intent === "walk" && ["home-birthday", "home-hero", "home-final", "guest-program"].includes(input.sourceBlock || "")) {
    const birthday = input.sourceBlock === "home-birthday";
    return {
      eyebrow: "Иркутск с Алёной",
      title: birthday ? "День рождения в Иркутске" : "Составить индивидуальную программу",
      description: birthday
        ? "Расскажите о любимых местах и интересах именинника, дате и вашей компании."
        : "Укажите даты, сколько у вас времени и что хочется посмотреть в Иркутске.",
      requestType: "route_request",
      submitLabel: birthday ? "Обсудить день рождения" : "Обсудить программу",
      showDate: true,
      showPeople: true,
      showFormat: false,
    };
  }

  if (intent === "walk") {
    return {
      eyebrow: CTA.assist.label,
      title: "Подобрать прогулку",
      description:
        "Расскажите, как с вами связаться - подберём самостоятельный маршрут или формат с Алёной. Длинное сообщение не обязательно.",
      requestType: "route_request",
      submitLabel: CTA.assist.label,
      showDate: true,
      showPeople: true,
      showFormat: false,
    };
  }

  if (intent === "souvenir") {
    return {
      eyebrow: "Сувениры",
      title: "Узнать о коллекции",
      description:
        "Оставьте контакт - уточним наличие или сообщим о запуске. Название позиции передаётся автоматически, если вы пришли со страницы товара.",
      requestType: "souvenir_general",
      submitLabel: "Написать о коллекции",
      showDate: false,
      showPeople: false,
      showFormat: false,
    };
  }

  if (intent === "ar") {
    return {
      eyebrow: "AR-открытки",
      title: "Вопрос по открытке",
      description:
        "Контекст открытки сохраняется автоматически. Достаточно имени и контакта.",
      requestType: "ar_postcard_preorder",
      submitLabel: "Написать об открытке",
      showDate: false,
      showPeople: false,
      showFormat: false,
    };
  }

  if (intent === "photo") {
    return {
      eyebrow: "Фотоархив",
      title: "Вопрос по кадру",
      description:
        "Можно спросить о месте на фото или предложить свой снимок - сначала оставьте контакт.",
      requestType: "photo_submission_question",
      submitLabel: CTA.contactSecondary.label,
      showDate: false,
      showPeople: false,
      showFormat: false,
    };
  }

  if (intent === "explore" || articleSlug) {
    return {
      eyebrow: "Исследовать",
      title: "Вопрос о городе",
      description:
        "Если материал навёл на мысль о маршруте - напишите. Ссылку на статью сохраним в заявке.",
      requestType: "content_question",
      submitLabel: CTA.assist.label,
      showDate: false,
      showPeople: false,
      showFormat: false,
    };
  }

  return {
    eyebrow: "Контакты",
    title: "Напишите Алёне",
    description:
      "Оставьте контакт и расскажите, чем вам помочь.",
    requestType: "general_contact",
    submitLabel: "Отправить сообщение",
    showDate: false,
    showPeople: false,
    showFormat: false,
  };
}

export default async function ContactPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const settings = await getSiteSettings();
  const sp = await searchParams;
  const intent = first(sp.sourceBlock) === "baikal" ? "baikal" : first(sp.intent);
  const productType = first(sp.productType);
  const slug = first(sp.slug);
  const articleSlug = first(sp.article);
  const passportVersion = first(sp.passport);
  const sourceBlock = intent === "baikal" ? "baikal" : first(sp.sourceBlock) ?? "contact-page";
  const registrationRequested = intent === "event" && isEventRegistrationSource(sourceBlock);
  let eventRegistration: Awaited<ReturnType<typeof readEventRegistration>> = null;
  let registrationUnavailable = false;
  if (registrationRequested) {
    try {
      if (!process.env.DATABASE_URL) registrationUnavailable = true;
      else {
        const { getPayloadClient } = await import("@/lib/payload");
        eventRegistration = await readEventRegistration(await getPayloadClient(), slug);
      }
    } catch { registrationUnavailable = true; }
    if (!eventRegistration) return (
      <div className="pt-24 min-h-screen sh-template" data-sh-template="contact">
        <section className="mx-auto max-w-3xl px-6 py-16">
          <h1 className="type-page-title">{registrationUnavailable ? "Не удалось проверить запись" : "Запись на мероприятие недоступна"}</h1>
          <p className="type-body text-muted-foreground mt-4">{registrationUnavailable ? "Попробуйте открыть мероприятие позже." : "Мероприятие завершилось, не опубликовано или запись на него закрыта."}</p>
          <div className="flex flex-wrap gap-3 mt-6">
            <Link href="/events" className="sh-button sh-button--primary">К мероприятиям</Link>
            <Link href="/contact" className="sh-button sh-button--secondary">Связаться с Алёной</Link>
          </div>
        </section>
      </div>
    );
  }
  const { isEnabled } = await draftMode();
  const isExcursionRequest = productType === "excursion" || intent === "excursion";
  const excursionContext = isExcursionRequest && slug
    ? await getExcursionBySlug(slug, { draft: isEnabled })
    : null;

  const chrome = resolveContactChrome({
    sourceBlock,
    intent,
    productType,
    slug,
    articleSlug,
    passportVersion,
  });

  const isRouteLike =
    productType === "route" ||
    intent === "route" ||
    (intent === "walk" && Boolean(slug));

  const routeContext =
    isRouteLike && slug
      ? {
          slug,
          title: slug.replace(/-/g, " "),
        }
      : productType === "route" && slug
        ? { slug, title: slug.replace(/-/g, " ") }
        : undefined;

  const sourceTitle = eventRegistration ? eventRegistration.title : intent === "event" && slug ? first(sp.sourceTitle) || slug
    : intent === "baikal" ? "Байкал из Иркутска"
    : intent === "souvenir" && !slug ? "Сувениры"
    : intent === "ar" && !slug ? "AR-открытки"
    : intent === "walk" && sourceBlock === "home-birthday" ? "День рождения в Иркутске"
    : intent === "walk" && ["home-hero", "home-final", "guest-program"].includes(sourceBlock) ? "Индивидуальная программа"
    : intent === "passport"
    ? `Паспорт путешественника - ${passportVersion === "child" ? "детская" : "взрослая"} версия`
    : excursionContext?.title
    ? excursionContext.title
    : routeContext?.title
      ? routeContext.title
    : articleSlug
      ? `Статья: ${articleSlug}`
      : slug
        ? `${productType ?? intent ?? "request"}:${slug}`
        : chrome.title;

  return (
    <div className="pt-24 min-h-screen sh-template" data-sh-template="contact">
      <div className="mx-auto max-w-7xl px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 lg:gap-24">
          <div className="lg:sticky lg:top-32 lg:self-start flex flex-col gap-10">
            <div>
              <p className="type-eyebrow text-muted-foreground mb-4">
                <ManagedText field={headingByDefault("chrome", "eyebrow", chrome.eyebrow)} fallback={chrome.eyebrow} />
              </p>
              <h1 className="type-page-title text-foreground mb-6 max-w-[14ch] leading-[1.14]!">
                {intent === "event" && slug ? sourceTitle : <ManagedText field={headingByDefault("chrome", "heading", chrome.title)} fallback={chrome.title} />}
              </h1>
              <p className="type-lead text-muted-foreground mb-4 max-w-sm text-pretty">
                <ManagedText field={headingByDefault("chrome", "subtitle", chrome.description)} fallback={chrome.description} />
              </p>
              {eventRegistration && <div className="mb-6 border-t border-border pt-4 text-sm leading-relaxed">
                <p>{eventRegistration.dateLabel}</p>
                {(eventRegistration.venue || eventRegistration.address) && <p>{[eventRegistration.venue, eventRegistration.address].filter(Boolean).join(" · ")}</p>}
                <p className="font-medium mt-2">{formatEventPrice(eventRegistration.price) || "Стоимость уточняется"}</p>
                <p className="text-muted-foreground mt-2">Заявка не является подтверждением брони или оплатой.</p>
              </div>}
              <p className="type-body-sm text-muted-foreground mb-8 max-w-sm text-pretty">
                Для программ компаний и делегаций - раздел{" "}
                <Link
                  href={CTA.b2bNav.href}
                  className="text-baikal underline underline-offset-2"
                >
                  {CTA.b2bNav.label}
                </Link>
                .
              </p>
              <div className="flex flex-col gap-3">
                <p className="type-eyebrow text-muted-foreground">
                  <ManagedText field="contact_contact_01" />
                </p>
                {settings.contact.email && <a className="inline-flex min-h-11 items-center gap-2 text-baikal underline underline-offset-4" href={`mailto:${settings.contact.email}`}>{settings.contact.email}</a>}
                <MessengerLinks
                  contact={settings.contact}
                  sourceType="contact"
                  sourceBlock="contact-page"
                  layout="column"
                  socialDisclaimer={settings.socialDisclaimerText}
                />
              </div>
            </div>

            <div>
              <h2 className="type-ui-label mb-4"><ManagedText field="contact_contact_02" /></h2>
              <ul className="flex flex-col gap-2 type-body-sm text-muted-foreground">
                <li>Самостоятельная прогулка по городу</li>
                <li>Прогулка с Алёной</li>
                <li>Вопросы по материалам и фотоархиву</li>
                <li>
                  Корпоративные программы - через{" "}
                  <Link
                    href={CTA.b2bNav.href}
                    className="text-baikal underline underline-offset-2"
                  >
                    {CTA.b2bNav.label}
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div id="lead-form" className="scroll-mt-28">
            <h2 className="type-section-title mb-6 lg:hidden leading-[1.14]!">{intent === "event" && slug ? sourceTitle : <ManagedText field={headingByDefault("chrome", "heading", chrome.title)} fallback={chrome.title} />}</h2>
            <ContactForm
              key={JSON.stringify([sourceBlock, sourceTitle, slug])}
              consentText={settings.leadSettings.consentText}
              consentVersion={settings.leadSettings.consentVersion}
              privacyPolicyUrl={settings.leadSettings.privacyPolicyUrl}
              serviceType={isExcursionRequest ? "excursion" : intent === "walk" || intent === "baikal" ? "individual_tour" : "general"}
              eventSlug={eventRegistration?.slug ?? (intent === "event" ? slug : undefined)}
              sourceSlug={eventRegistration?.slug ?? slug}
              sourceTitle={sourceTitle}
              excursionSlug={isExcursionRequest ? slug : undefined}
              excursionTitle={excursionContext?.title}
              sourceBlock={sourceBlock}
              defaultRequestType={chrome.requestType}
              defaultMessage={sourceBlock === "passport-stamps" && intent === "passport" ? "Хочу уточнить, где можно поставить печать в паспорте путешественника." : intent === "passport" ? `Хочу узнать о ${passportVersion === "child" ? "детском" : "взрослом"} паспорте путешественника: цена, наличие и как приобрести.` : undefined}
              showDate={chrome.showDate}
              showPeopleCount={chrome.showPeople}
              showFormat={chrome.showFormat}
              submitLabel={chrome.submitLabel}
              materialContext={
                articleSlug
                  ? { slug: articleSlug, title: articleSlug }
                  : undefined
              }
              routeContext={routeContext}
              fallbackContact={settings.contact}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
