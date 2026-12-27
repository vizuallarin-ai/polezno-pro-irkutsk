"use client";
import Image from "next/image";
import Link from "next/link";
import { MapPin, Stamp } from "lucide-react";
import { NavigatorIconLinks } from "@/components/visual/navigator-icon-links";
import { navigatorPointLinks } from "@/lib/navigator-point-links";
import type { PassportPartner } from "./passport-experience";
import styles from "./passport-actions.module.css";

function safeContactUrl(value: string) {
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function PassportPartnerCard({ partner: p, preview }: { partner: PassportPartner; preview: boolean }) {
  // A published physical address is the prerequisite for external place search.
  // Never send a mobile partner, incomplete location or demonstration as a physical point.
  const isExactAreal = p.name.trim() === "Ареал" && p.address.replace(/\s+/gu, " ").trim() === "Иркутск, Пионерский переулок, 3";
  const directions = p.status === "published" && !p.demo && p.address.trim()
    ? (isExactAreal ? { yandex: "https://yandex.ru/maps/-/CXh6NLOt", gis: "https://2gis.ru/irkutsk/firm/70000001074553978" } : navigatorPointLinks({ address: p.address, title: p.name }))
    : null;
  const contact = safeContactUrl(p.url);
  const benefits = p.benefits.trim();
  const pendingBenefit = /уточня|не подтверж|разрабатыва/iu.test(p.benefitConditions);
  return <article id={`stamp-${p.id}`} className={styles.partnerCard} data-partner-catalog-card>
    <div className={styles.partnerHeading}>
      {p.logo && <Image src={p.logo} alt="" width={52} height={52} className={styles.partnerLogo} />}
      <div className="min-w-0">
        {p.categoryName && <p className={styles.partnerCategory}>{p.categoryName}</p>}
        {preview && (p.demo || p.status !== "published") && <p className={styles.partnerCategory}>{p.demo ? "Демонстрация" : "Черновик"}</p>}
        <h3 className="type-editorial [overflow-wrap:anywhere]">{p.name}</h3>
        {p.description && <p className={styles.partnerCopy}>{p.description}</p>}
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
        <dt><Stamp size={16} aria-hidden="true" /> Печати в паспорте</dt>
        <dd className={styles.partnerStamp}>
          {p.stampImage && <Image src={p.stampImage} alt={`Печать «${p.name}»`} width={56} height={56} className={styles.partnerStampImage} />}
          <div className="min-w-0">
            <p className="whitespace-pre-line">{p.stampConditions || "Условия получения уточняются"}</p>
            <p className={styles.partnerHint}>{p.adult && p.child ? "Обе версии паспорта" : p.adult ? "Общий паспорт" : p.child ? "Детский паспорт" : "Версия паспорта уточняется"}</p>
          </div>
        </dd>
      </div>
      <div className={styles.partnerFact}>
        <dt>Преимущества по паспорту</dt>
        <dd>
          {pendingBenefit && benefits && benefits !== "–" && benefits !== "-" && <p className={styles.partnerPending}>Условия уточняются</p>}
          <p className="whitespace-pre-line">{benefits || "Уточняется"}</p>
          {p.benefitConditions && <p className={styles.partnerHint}>{p.benefitConditions}</p>}
        </dd>
      </div>
    </dl>
    {p.routeHref && p.routeTitle && <Link className="sh-button sh-button--secondary self-start" href={p.routeHref}>В маршруте «{p.routeTitle}»</Link>}
    {contact && <a className="sh-button sh-button--secondary self-start" href={contact} target={contact.startsWith("/") ? undefined : "_blank"} rel="noopener noreferrer">Сайт партнёра</a>}
  </article>;
}
