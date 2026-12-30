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
export function PassportPartnerCard({ partner: p, preview, headingLevel = 3 }: { partner: PassportPartner; preview: boolean; headingLevel?: 2 | 3 }) {
  const href = partnerDetailHref(p.id);
  if (preview || p.demo || p.status !== "published" || !href) return preview ? <PassportPartnerDetails partner={p} preview /> : null;
  const directions = partnerDirections(p);
  const parts=splitStampConditions(p.stampConditions);
  const {titles,structured}=parts;
  const conditions=compactStampConditionText(parts);
  const presentation=passportPartnerPresentation(p);
  const stampCount=passportStampCountLabel(titles.length);
  const pendingBenefit = /уточня|не подтверж|разрабатыва/iu.test(p.benefitConditions);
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
        <div className={compact.conditionFact}><dt>{structured||!conditions?"Условия получения":"Сведения о получении"}</dt><dd className={compact.multilineCopy}>{conditions||"Условия получения уточняются"}</dd></div>
        <div className={compact.fact}>
          <dt><MapPin size={16} aria-hidden="true" /><span className="sr-only">Местоположение</span></dt>
          <dd>
            <p>{p.address || p.stampLocation || "Местоположение уточняется"}</p>
            {p.openingHours && <p className={styles.partnerHint}>{p.openingHours}</p>}
            {directions && <NavigatorIconLinks yandex={directions.yandex} gis={directions.gis} label={p.name} className={styles.partnerNavigators} />}
          </dd>
        </div>
      </dl>
      {p.benefits.trim()&&p.benefits.trim().length<=100&&!/^(?:[-–—]|Уточняется)$/iu.test(p.benefits.trim())&&<p className={`${compact.benefit} ${compact.multilineCopy}`}>{p.benefits}{pendingBenefit&&<span className={styles.partnerHint}> · Условия уточняются</span>}</p>}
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
  const pendingBenefit = /уточня|не подтверж|разрабатыва/iu.test(p.benefitConditions);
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
        <dt>{structured?"Условия получения":"Сведения о получении"}</dt>
        <dd className={compact.multilineCopy}>{conditions||"Условия получения уточняются"}</dd>
      </div>
      <div className={styles.partnerFact}>
        <dt>Преимущества по Паспорту</dt>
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
