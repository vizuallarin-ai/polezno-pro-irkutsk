import { ManagedText } from "@/components/cms/managed-text";
import { PhotoCredit } from "@/components/visual/photo-credit";
import Image from "next/image";
import Link from "next/link";
import { CalendarDays, BookOpen, Baby, Camera, Gift, Mountain, MapPinned, Users, type LucideIcon } from "lucide-react";
import type { ExperienceItem } from "@/lib/data/experiences";
import { discoverDurations } from "@/lib/discover-durations";
import { imagePositionStyle, getExcursionCoverPosition } from "@/lib/image-art-direction";
import { formatRussianText as ru } from "@/lib/typography/russian";
import styles from "./discover-sections.module.css";

export type DiscoverIdeaKind = "events" | "children" | "passport" | "photos" | "souvenirs" | "baikal" | "custom" | "club";
export type DiscoverIdea = { href: string; label: string; kind: DiscoverIdeaKind; external?: boolean };

const ideaVisuals: Record<DiscoverIdeaKind, { Icon: LucideIcon; description: string }> = {
  events: { Icon: CalendarDays, description: "Ближайшие события в городе" },
  children: { Icon: Baby, description: "Открывать Иркутск всей семьёй" },
  passport: { Icon: BookOpen, description: "Посетить городские точки со штампами" },
  photos: { Icon: Camera, description: "Городские виды и детали архитектуры" },
  souvenirs: { Icon: Gift, description: "Выбрать что-то на память" },
  baikal: { Icon: Mountain, description: "Обсудить поездку к озеру" },
  custom: { Icon: MapPinned, description: "Индивидуальный план с Алёной" },
  club: { Icon: Users, description: "Сообщество любителей истории Иркутска" },
};

function DiscoverTourCard({ experience }: { experience: ExperienceItem }) {
  const cover = experience.cover && !experience.cover.includes("map-preview.svg") ? experience.cover : undefined;
  const durations = discoverDurations(experience);
  const credit = experience.coverCredit;
  return (
    <li className={styles.tourItem}>
      <article className={styles.tourCard}>
        {cover && (
          <figure className={styles.tourPhoto}>
            <div className={styles.tourImage}>
              <Image src={cover} alt={experience.coverAlt || ""} fill sizes="(max-width: 599px) 100vw, (max-width: 1023px) 34vw, 33vw"
                className="image-art-crop" style={imagePositionStyle(getExcursionCoverPosition(experience.slug))} />
              {credit && <PhotoCredit className="photo-credit-overlay" author={credit.author} sourceUrl={credit.source} license={credit.license} licenseUrl={credit.licenseUrl} modification="Изображение кадрировано для отображения на сайте." />}
            </div>
          </figure>
        )}
        <div className={styles.tourBody}>
          <div className={styles.tourHeading}>
            <p className={styles.kicker}>{durations.length > 1 ? "Экскурсия и мастер-класс" : "Экскурсия"}</p>
            <h3>{ru(experience.title)}</h3>
          </div>
          {durations.length > 0 && <dl className={styles.durationList} aria-label="Длительность">
            {durations.map(({ label, value }) => <div key={label} className={styles.durationRow}>
              <dt>{label}</dt><dd>{ru(value)}</dd>
            </div>)}
          </dl>}
          {experience.description && <p className={styles.tourDescription}>{ru(experience.description)}</p>}
          <Link className={`sh-button sh-button--secondary ${styles.tourAction}`} aria-label={`Подробнее об экскурсии: ${experience.title}`} href={experience.href}>Подробнее об экскурсии</Link>
        </div>
      </article>
    </li>
  );
}

export function DiscoverTourSection({ title, titleField, tours }: { title: string; titleField?: string; tours: ExperienceItem[] }) {
  if (!tours.length) return null;
  return (
    <section className={styles.tourSection} aria-labelledby="discover-tours-title" data-discover-tours>
      <div className={styles.sectionHeading}>
        <h2 className="type-section-title" id="discover-tours-title"><ManagedText field={titleField} fallback={title} /></h2>
        <Link className="sh-button sh-button--primary" href="/map?filter=guided">Все экскурсии с Алёной</Link>
      </div>
      <ul className={styles.tourGrid}>
        {tours.map(experience => <DiscoverTourCard experience={experience} key={experience.id} />)}
      </ul>
    </section>
  );
}

export function DiscoverIdeasSection({ title, titleField, ideas }: { title: string; titleField?: string; ideas: DiscoverIdea[] }) {
  return (
    <section data-contact-options className={styles.ideasSection} aria-labelledby="discover-ideas-title">
      <h2 className="type-section-title" id="discover-ideas-title"><ManagedText field={titleField} fallback={title} /></h2>
      <ul className={styles.ideaGrid}>
        {ideas.map(item => {
          const { Icon, description } = ideaVisuals[item.kind];
          const content = <>
            <span className={styles.ideaIcon}><Icon size={22} strokeWidth={1.6} aria-hidden="true" /></span>
            <span className={styles.ideaCopy}>
              <span className={styles.ideaTitle}>{ru(item.label)}</span>
              <span className={styles.ideaDescription}>{description}</span>
              {item.external && <span className={styles.newTab}>Внешняя ссылка · новая вкладка</span>}
            </span>
          </>;
          return <li className={styles.ideaItem} key={item.kind}>
            {item.external ? <a className={styles.ideaLink} href={item.href} target="_blank" rel="noopener noreferrer">{content}</a>
              : <Link className={styles.ideaLink} href={item.href}>{content}</Link>}
          </li>;
        })}
      </ul>
    </section>
  );
}
