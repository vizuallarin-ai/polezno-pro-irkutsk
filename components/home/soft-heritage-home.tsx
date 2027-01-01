import { HomeFreshness } from "./home-freshness";

import { headingByDefault } from "@/lib/public-headings";
import { ManagedText } from "@/components/cms/managed-text";
import { editorialCropProps } from "@/lib/editorial-crop";
import Image from "next/image";
import Link from "next/link";
import styles from "./soft-heritage-home.module.css";
import { ActionLink } from "@/components/design-system/action-link";
import { getSiteSettings } from "@/lib/site-settings";
import { getHomeHeroPhoto } from "@/lib/photos";


import { BookOpen, Compass, MapPinned, NotebookTabs, CalendarDays, GraduationCap } from "lucide-react";

import { getPhotoArtPosition, imagePositionStyle } from "@/lib/image-art-direction";
import { PhotoCredit } from "@/components/visual/photo-credit";
import { AuthorBlock } from "@/components/sections/author-block";
import { HomeTopicSection } from "@/components/sections/home-topic-section";

import { getHomeCtas } from "@/lib/home-ctas";

const verifiedHeroPhoto = {
  imageUrl: "/media/irkutsk-angara-bridge-ilya-kiselev-1920x1080.webp",
  imageAlt: "Мост через Ангару и панорама Иркутска",
  title: "Иркутск и Ангара с высоты",
  authorName: "Илья Киселёв",
  slug: "irkutsk-angara-bridge-ilya-kiselev",
  rightsType: "user_permission",
} as const;

const scenarios = [
  { title: "Пойти на экскурсию", description: "Авторские маршруты по городу", href: "/map?filter=guided", tag: "01", anchorId: "scenario-guest" },
  { title: "Посетить мероприятие", description: "Встречи и события об Иркутске", href: "/events", tag: "02" },
  { title: "Составить индивидуальную программу", description: "Город под ваш ритм и интерес", href: "/contact?intent=walk&sourceBlock=home-hero#lead-form", tag: "03" },
  { title: "Пройти обучение", description: "Знание города как профессиональный инструмент", href: "/business?taskType=staff_training&sourceBlock=home-hero#business-form", tag: "04" },
  { title: "Исследовать город", description: "Истории, места и фотографии", href: "/explore", tag: "05", anchorId: "scenario-local" },
  { title: "Паспорт путешественника", description: "Собирать Иркутск в собственном темпе", href: "/passport", tag: "06" },
];

export default async function SoftHeritageHomePage() {
  const [settings, photo] = await Promise.all([getSiteSettings(), getHomeHeroPhoto()]);
  const freshness=settings.homeFreshnessEnabled ? await (await import("@/lib/home-freshness/server")).getHomeFreshness() : null;
  const icons = [MapPinned, CalendarDays, Compass, GraduationCap, BookOpen, NotebookTabs];
  const heroCtas = getHomeCtas("home-hero", settings.homeCtas);
  const primaryHref = heroCtas.find((cta) => cta.label === "Выбрать экскурсию")?.href ?? "/map?filter=guided";
  const hero = photo?.imageUrl && !photo.imageUrl.includes("map-preview.svg") ? photo : verifiedHeroPhoto;
  const heroCrop = hero === photo ? photo?.editorialCrop : undefined;
  const image = heroCrop && photo?.originalImageUrl ? photo.originalImageUrl : hero.imageUrl;
  const authorPhoto = settings.authorPhotoUrl && !settings.authorPhotoUrl.endsWith("founder-portrait.svg")
    ? settings.authorPhotoUrl
    : "/media/irkutsk-alena-blue-sky-anna-samoilova-800x600.webp";
  const authorPhotoCredit = settings.authorPhotoUrl && !settings.authorPhotoUrl.endsWith("founder-portrait.svg")
    ? settings.authorPhotoCredit
    : "Анна Самойлова";

  return (
    <div className={`${styles.creativeRoot} creative-foundation-page`}>
      <div id="prototype-content" className={styles.fullHome}>
        <section data-home-section="hero" className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.heroCopy}>
            <p className={styles.heroKicker}><ManagedText field="home_hero_eyebrow" /></p>
            <h1 id="hero-title"><ManagedText field="home_hero_title" /></h1>
            <p className={styles.heroLead}><ManagedText field="home_hero_subtitle" /></p>
            <div className={styles.heroActions}>
              <ActionLink className={styles.primaryButton} href={primaryHref} label="Выбрать экскурсию" />
              <ActionLink className={styles.secondaryButton} href="/explore" label="Исследовать город" variant="secondary" />
              <ActionLink className={styles.secondaryButton} href="/passport" label="Паспорт путешественника" variant="secondary" />
            </div>
          </div>
          <figure className={styles.heroPhoto}>
            <Image src={image} alt={hero.imageAlt} fill priority sizes="(max-width: 600px) 58rem, (max-width: 820px) 54rem, (max-width: 1390px) 100vw, 1278px" className="image-art-crop" style={imagePositionStyle(getPhotoArtPosition(hero.slug))} {...editorialCropProps(heroCrop)} />
            <figcaption>
              <PhotoCredit author={hero.authorName} sourceLabel={hero === photo ? photo?.sourceName : undefined}
                sourceUrl={hero === photo ? photo?.sourceUrl : undefined} license={hero === photo ? photo?.licenseText : undefined}
                reviewedOwnerPhoto={hero === photo && photo?.reviewedOwnerPhotoId ? {assetId: photo.reviewedOwnerPhotoId, imageSrc: image} : undefined}
                photoTitle={hero.title} modification={hero === photo && photo?.rightsType === "licensed" ? photo?.artifactAttribution?.modificationNote || "Изображение кадрировано для отображения на сайте." : undefined} />
            </figcaption>

          </figure>
        </section>

        <section data-home-section="author" className={styles.about+" "+styles.aboutFeature} aria-label="О проекте">
          <AuthorBlock
            name={settings.authorName}
            role={settings.authorRole}
            shortText={settings.authorShortText}
            photoUrl={authorPhoto}
            editorialCrop={settings.authorEditorialCrop}
            photoCredit={authorPhotoCredit}
            photoAttribution={authorPhoto === settings.authorPhotoUrl ? settings.authorPhotoAttribution : undefined}
          />
        </section>

        <section data-home-section="scenarios" className={styles.scenarios} id="scenarios" aria-labelledby="scenario-title">
          <div className={styles.sectionHeading}>
            <h2 id="scenario-title"><ManagedText field="home_scenario_heading" /></h2>
            <div className="flex flex-wrap gap-3">
              <Link id="home-places" className="sh-button sh-button--secondary" href="/discover/guest">Для гостей города</Link>
              <Link className="sh-button sh-button--secondary" href="/discover/local">Для иркутян</Link>
            </div>
          </div>
          <div className={styles.scenarioGrid}>
            {scenarios.map((scenario,index) => {const Icon=icons[index]; return <Link id={scenario.anchorId} className={`${styles.scenarioCard} sh-card`} href={scenario.href} key={scenario.tag}>
              <span className={styles.scenarioNumber}><Icon size={22} strokeWidth={1.6} aria-hidden="true" /></span>
              <span className={styles.scenarioText}><strong><ManagedText field={headingByDefault("homeScenario", "heading", scenario.title)} fallback={scenario.title} /></strong><small><ManagedText field={headingByDefault("homeScenario", "subtitle", scenario.description)} fallback={scenario.description} /></small></span>
            </Link>})}
          </div>
        </section>

        {freshness&&<HomeFreshness cards={freshness.cards}/>}

        <section data-home-section="passport" className={styles.passport} aria-label="Паспорт путешественника"><p className={styles.eyebrow}><ManagedText field="home_passport_eyebrow" /></p><h2><ManagedText field="home_passport_heading" /></h2><ActionLink className={styles.passportAction} href="/passport" label="Открыть Паспорт" /></section>

        <div data-home-section="baikal" className={styles.baikal}>
          <HomeTopicSection
            {...settings.homeTopics.baikal}
            editorialLayout
            ctaLabel="Обсудить поездку на Байкал"
            href="/contact?intent=baikal&sourceBlock=baikal#lead-form"
          />
        </div>

        <section data-home-section="business" className={styles.businessLinks} aria-labelledby="home-business-heading">
          <h2 id="home-business-heading">Для особых задач</h2>
          <div><Link className="sh-button sh-button--secondary" href="/business?taskType=corporate_event&sourceBlock=home-business#business-form">Корпоративные программы</Link><Link className="sh-button sh-button--secondary" href="/contact?intent=walk&sourceBlock=home-birthday#lead-form">День рождения в Иркутске</Link><Link className="sh-button sh-button--secondary" href="/business?taskType=delegation&sourceBlock=home-business#business-form">Приём делегации</Link><Link className="sh-button sh-button--secondary" href="/business?taskType=consulting&sourceBlock=home-business#business-form">Консультация</Link><Link className="sh-button sh-button--secondary" href="/passport">Паспорт путешественника</Link></div>
        </section>


        <section data-home-section="contact" className={styles.finalCta} aria-labelledby="final-title">
          <div className={styles.finalInner}><div className={styles.finalCopy}><p className={styles.eyebrow}><ManagedText field="home_final_eyebrow" /></p><h2 id="final-title"><ManagedText field="home_final_heading" /></h2></div>
          <div className={styles.finalActions}><ActionLink className={styles.finalPrimary} href={primaryHref} label="Выбрать экскурсию" /><ActionLink className={styles.finalSecondary} href="/contact" label="Связаться с Алёной" variant="secondary" /></div></div>
        </section>
      </div>
    </div>
  );
}
