"use client";
import Image from "next/image";
import Link from "next/link";
import { MapPin, Stamp } from "lucide-react";
import { NavigatorIconLinks } from "@/components/visual/navigator-icon-links";
import { EditorialCard, EditorialCardAction } from "@/components/visual/editorial-card";
import { navigatorPointLinks } from "@/lib/navigator-point-links";
import type { PassportPartner } from "./passport-experience";
import styles from "./passport-actions.module.css";
import compact from "./passport-partner.module.css";
import { partnerDetailHref, splitStampConditions, compactStampConditionText, passportPartnerPresentation, passportStampCountLabel } from "@/lib/passport-partner-presentation";

function safeContactUrl(value: string) {
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

function partnerDirections(p: PassportPartner) {
  // A published physical address is the prerequisite for external place search.
  // Never send a mobile partner, incomplete location or demonstration as a physical point.
  const isExactAreal = p.name.trim() === "Ареал" && p.address.replace(/\s+/gu, " ").trim() === "Иркутск, Пионерский переулок, 3";
  return p.status === "published" && !p.demo && p.address.trim()
    ? (isExactAreal ? { yandex: "https://yandex.ru/maps/-/CXh6NLOt", gis: "https://2gis.ru/irkutsk/firm/70000001074553978" } : navigatorPointLinks({ address: p.address, title: p.name }))
    : null;
}
/** Only explicit existing benefit copy; no value or type inference. */
function hasKnownBenefit(benefits: string) {
  return Boolean(benefits && !/^(?:[-–—]|Уточняется)$/iu.test(benefits));
}

/** Recognize explicit status-only lines, not keywords in author prose or
 * numbers. Normalization is for the visual state only; render original copy. */
function benefitCopyState(value: string) {
  let pending = false;
  let absent = false;
  for (const rawLine of value.split(/\r?\n/u)) {
    const line = rawLine.trim().replace(/[.!?…;,]+$/u, "").trim().replace(/\s+/gu, " ");
    // Exact compound status-only phrase observed in the published benefit conditions.
    if (/^условия применения скидки, срок и порядок получения уточняются$/iu.test(line)) pending = true;
    if (/^(?:(?:условия(?: получения(?: (?:бонуса|скидки|преимуществ))?)?|скидк[аи]|бонус(?:ы)?|преимуществ[оа]|размер скидки|предложение|льгот[аы])(?: по Паспорту)?(?:\s+\d+(?:[.,]\d+)?\s*%)?\s+)?(?:(?:пока(?: ещё| еще)?|ещ[её])\s+)?(?:уточня(?:ется|ются)|буд(?:ет|ут) уточн[её]н(?:а|о|ы)?|разрабатыва(?:ется|ются)|согласовыва(?:ется|ются)|на согласовании|не подтвержд[её]н(?:а|о|ы)?)(?: перед посещением| у партн[её]ра| на кассе)?$/iu.test(line)) pending = true;
    if (/^(?:(?:бонус(?:ы|а|ов)?|скидк[аи]|скидок|преимуществ[оа]?|льгот[аы]?)(?: по Паспорту)?(?:\s+\d+(?:[.,]\d+)?\s*%)?\s+)?(?:(?:пока(?: ещё| еще)?|ещ[её])\s+)?(?:не предусмотрен(?:а|о|ы)?|отсутству(?:ет|ют)|не предоставля(?:ется|ются)|нет)$/iu.test(line) ||
        /^нет (?:бонус(?:а|ов)|скид(?:ки|ок)|преимуществ|льгот)(?: по Паспорту)?$/iu.test(line)) absent = true;
  }
  const dashOnly = /^[-–—]+$/u.test(value.trim().replace(/[.!?…;,]+$/u, "").trim());
  return {pending, absent, dashOnly};
}

function hasConfirmedBenefit(benefits: string, conditions: string) {
  const benefitState = benefitCopyState(benefits);
  const conditionState = benefitCopyState(conditions);
  // A dash in conditions can mean no extra restrictions; only explicit
  // pending/no-benefit statements there invalidate the highlighted benefit.
  return hasKnownBenefit(benefits) && !benefitState.dashOnly && !benefitState.pending && !benefitState.absent
    && !conditionState.pending && !conditionState.absent;
}

export function PassportPartnerCard({ partner: p, preview, headingLevel = 3 }: { partner: PassportPartner; preview: boolean; headingLevel?: 2 | 3 }) {
  const href = partnerDetailHref(p.id);
  if (preview || p.demo || p.status !== "published" || !href) return preview ? <PassportPartnerDetails partner={p} preview /> : null;
  const directions = partnerDirections(p);
  const parts=splitStampConditions(p.stampConditions);
  const {titles,structured}=parts;
  const conditions=compactStampConditionText(parts);
  const presentation=passportPartnerPresentation(p);
  const stampCount=passportStampCountLabel(titles.length);
  const benefits = p.benefits.trim();
  const benefitConditionState = benefitCopyState(p.benefitConditions);
  const confirmedBenefit = hasConfirmedBenefit(benefits,p.benefitConditions);
  return <EditorialCard kind="partner" headingLevel={headingLevel} id={`stamp-${p.id}`} partnerCatalogCard className={compact.compactCard}
    label="Партнёр Паспорта" meta={p.categoryName?<span>{p.categoryName}</span>:undefined}
    title={p.logo?<span className={compact.titleLine}><Image src={p.logo} alt="" width={52} height={52} className={styles.partnerLogo} /><span>{presentation.title}</span></span>:presentation.title}
    subtitle={presentation.byline||undefined}
    summary={p.description.trim()&&p.description.trim().length<=120?<span className={compact.multilineCopy}>{p.description}</span>:undefined}
    facts={<>
      <dl className={compact.facts}>
        <div className={compact.fact}>
          <dt><Stamp size={16} aria-hidden="true" /><span className="sr-only">Печати в Паспорте</span></dt>
          <dd>
            {stampCount && <p className={compact.stampCount}>{stampCount}</p>}
            {titles.length > 0 ? <ul className={compact.stamps}>{titles.map((title, i) => <li key={i}>{title}</li>)}</ul> : <p>Название печати уточняется</p>}
          </dd>
        </div>
        <div className={compact.conditionFact}><dt>{structured||!conditions?"Условия получения печати":"Сведения о получении"}</dt><dd className={compact.multilineCopy}>{conditions||"Условия получения уточняются"}</dd></div>
        <div className={compact.fact}>
          <dt><MapPin size={16} aria-hidden="true" /><span className="sr-only">Местоположение</span></dt>
          <dd>
            <p>{p.address || p.stampLocation || "Местоположение уточняется"}</p>
            {p.openingHours && <p className={styles.partnerHint}>{p.openingHours}</p>}
            {directions && <NavigatorIconLinks yandex={directions.yandex} gis={directions.gis} label={p.name} className={styles.partnerNavigators} />}
          </dd>
        </div>
      </dl>
      {benefitConditionState.pending||benefitConditionState.absent ? (p.benefitConditions.trim().length<=100 ? <p className={`${compact.benefit} ${compact.multilineCopy}`}>{p.benefitConditions}</p> : null) : (benefits&&benefits.length<=100&&hasKnownBenefit(benefits)&& <div className={confirmedBenefit ? compact.benefitPanel : undefined}>{confirmedBenefit&&<p className={compact.benefitHeading}>Бонус по Паспорту</p>}<p className={`${compact.benefit} ${compact.multilineCopy}`}>{p.benefits}</p></div>)}
    </>}
    actions={<>{presentation.contactHref&&<EditorialCardAction href={presentation.contactHref}>Связаться с Алёной</EditorialCardAction>}
      <EditorialCardAction href={href} prefetch={false} primary ariaLabel={`Подробнее: ${p.name}`}>Подробнее</EditorialCardAction></>}
  />;
}
export function PassportPartnerDetails({ partner: p, preview = false, detail = false }: { partner: PassportPartner; preview?: boolean; detail?: boolean }) {
  const directions = partnerDirections(p);
  const presentation=passportPartnerPresentation(p);
  const contact = presentation.contactHref || safeContactUrl(p.url);
  const parts=splitStampConditions(p.stampConditions);
  const {titles,structured}=parts;
  const conditions=compactStampConditionText(parts);
  const stampCount=passportStampCountLabel(titles.length);
  const benefits = p.benefits.trim();
  const pendingBenefit = benefitCopyState(p.benefitConditions).pending;
  const confirmedBenefit = hasConfirmedBenefit(benefits,p.benefitConditions);
  return <article id={detail ? undefined : `stamp-${p.id}`} className={styles.partnerCard} data-partner-catalog-card={detail ? undefined : true} data-partner-detail={detail || undefined}>
    <div className={styles.partnerHeading}>
      {p.logo && <Image src={p.logo} alt="" width={52} height={52} className={styles.partnerLogo} />}
      <div className="min-w-0">
        {p.categoryName && <p className={styles.partnerCategory}>{p.categoryName}</p>}
        {preview && (p.demo || p.status !== "published") && <p className={styles.partnerCategory}>{p.demo ? "Демонстрация" : "Черновик"}</p>}
        {detail ? <h1 className={`type-editorial ${compact.detailHeading}`}>{presentation.title}</h1> : <h3 className="type-editorial [overflow-wrap:anywhere]">{presentation.title}</h3>}
        {presentation.byline && <p className={styles.partnerHint}>{presentation.byline}</p>}
        {p.description && <p className={`${styles.partnerCopy} ${compact.multilineCopy}`}>{p.description}</p>}
      </div>
    </div>
    <dl className={styles.partnerFacts}>
      <div className={styles.partnerFact}>
        <dt><MapPin size={16} aria-hidden="true" /> Местоположение</dt>
        <dd>
          <p>{p.address || p.stampLocation || "Местоположение уточняется"}</p>
          {p.address && p.stampLocation && p.stampLocation !== p.address && <p className={styles.partnerHint}>{p.stampLocation}</p>}
          {p.openingHours && <p className={styles.partnerHint}>Время работы: {p.openingHours}</p>}
          {directions && <NavigatorIconLinks yandex={directions.yandex} gis={directions.gis} label={p.name} className={styles.partnerNavigators} />}
        </dd>
      </div>
      <div className={styles.partnerFact}>
        <dt><Stamp size={16} aria-hidden="true" /> Печати в Паспорте</dt>
        <dd className={styles.partnerStamp}>
          {p.stampImage && <Image src={p.stampImage} alt={`Печать «${p.name}»`} width={56} height={56} className={styles.partnerStampImage} />}
          <div className="min-w-0">
            {stampCount&&<p className={compact.stampCount}>{stampCount}</p>}{titles.length?<ul className={compact.stamps}>{titles.map((title,i)=><li key={i}>{title}</li>)}</ul>:<p>Название печати уточняется</p>}
            <p className={styles.partnerHint}>{p.adult && p.child ? "Обе версии Паспорта" : p.adult ? "Общий Паспорт" : p.child ? "Детский Паспорт" : "Версия Паспорта уточняется"}</p>
          </div>
        </dd>
      </div>
      <div className={styles.partnerFact}>
        <dt>{structured||!conditions?"Условия получения печати":"Сведения о получении"}</dt>
        <dd className={compact.multilineCopy}>{conditions||"Условия получения уточняются"}</dd>
      </div>
      <div className={confirmedBenefit ? compact.detailBenefitPanel : styles.partnerFact}>
        <dt className={confirmedBenefit ? compact.benefitHeading : undefined}>{confirmedBenefit ? "Бонус по Паспорту" : "Преимущества по Паспорту"}</dt>
        <dd>
          {pendingBenefit && benefits && benefits !== "–" && benefits !== "-" && <p className={styles.partnerPending}>Условия уточняются</p>}
          <p className={compact.multilineCopy}>{benefits || "Уточняется"}</p>
          {p.benefitConditions && <p className={`${styles.partnerHint} ${compact.multilineCopy}`}>{p.benefitConditions}</p>}
        </dd>
      </div>
    </dl>
    {p.routeHref && p.routeTitle && <Link className={`sh-button sh-button--secondary self-start ${compact.detailAction}`} href={p.routeHref}>В маршруте «{p.routeTitle}»</Link>}
    {contact && <a className={`sh-button sh-button--secondary self-start ${compact.detailAction}`} href={contact} target={contact.startsWith("/") ? undefined : "_blank"} rel="noopener noreferrer">{presentation.contactHref?"Связаться с Алёной":"Сайт партнёра"}</a>}
  </article>;
}
