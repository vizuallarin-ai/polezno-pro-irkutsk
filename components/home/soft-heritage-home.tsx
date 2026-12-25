import { HomeFreshness } from "./home-freshness";
import { publicMediaCreditUrl } from "@/lib/public-media-credit";
import { headingByDefault } from "@/lib/public-headings";
import { ManagedText } from "@/components/cms/managed-text";
import { editorialCropProps } from "@/lib/editorial-crop";
import Image from "next/image";
import Link from "next/link";
import styles from "./soft-heritage-home.module.css";
import { ActionLink } from "@/components/design-system/action-link";
import { getSiteSettings } from "@/lib/site-settings";
import { getHomeHeroPhoto, getPhotoByMediaId } from "@/lib/photos";
import { getFeaturedExploreMaterials } from "@/lib/explore";
import { exploreCategoryLabel } from "@/lib/explore-constants";
import { BookOpen, Compass, MapPinned, NotebookTabs, CalendarDays, GraduationCap } from "lucide-react";
import { getFeaturedPhotos } from "@/lib/photos";
import { getPhotoArtPosition, imagePositionStyle } from "@/lib/image-art-direction";
import { PhotoCredit } from "@/components/visual/photo-credit";
import { getPhotoArtifactAttribution } from "@/lib/photo-artifact-attribution";
import { AuthorBlock } from "@/components/sections/author-block";
import { HomeTopicSection } from "@/components/sections/home-topic-section";
import { EditorialPhotoGrid } from "@/components/visual/editorial-photo-grid";
import { SouvenirsPreviewSection } from "@/components/sections/souvenirs-preview";
import { PlacesPreviewSection } from "@/components/sections/places-preview";
import { getHomeCtas } from "@/lib/home-ctas";
import { formatRussianText } from "@/lib/typography/russian";
import type { PublicPhoto } from "@/types/photos";

const approvedProjectPhotos: PublicPhoto[] = [
  { id: "portfolio-ornate-building", slug: "irkutsk-ornate-building-ilya-kiselev", title: "Декоративные детали фасада", description: "Архитектурный кадр с выразительными декоративными деталями.", category: "details", photoType: "detail", place: "Иркутск", authorName: "Илья Киселёв", rightsType: "user_permission", imageUrl: "/media/irkutsk-ornate-building-ilya-kiselev-1920x1080.webp", thumbnailUrl: "/media/irkutsk-ornate-building-ilya-kiselev-800x600.webp", imageAlt: "Декоративные детали фасада в Иркутске", relatedArticles: [], relatedRoutes: [] },
  { id: "portfolio-wood-carving", slug: "irkutsk-wood-carving-detail-ilya-kiselev", title: "Деталь фасада в Иркутске", description: "Архитектурная деталь, снятая в Иркутске.", category: "details", photoType: "detail", place: "Иркутск", authorName: "Илья Киселёв", rightsType: "user_permission", imageUrl: "/media/irkutsk-wood-carving-detail-ilya-kiselev-1920x1080.webp", thumbnailUrl: "/media/irkutsk-wood-carving-detail-ilya-kiselev-800x600.webp", imageAlt: "Декоративный орнамент на фасаде в Иркутске", relatedArticles: [], relatedRoutes: [] },
  { id: "portfolio-classical-facade", slug: "irkutsk-classical-facade-ilya-kiselev", title: "Классический городской фасад", description: "Фасад в городской среде Иркутска.", category: "modern-irkutsk", photoType: "modern", place: "Иркутск", authorName: "Илья Киселёв", rightsType: "user_permission", imageUrl: "/media/irkutsk-classical-facade-ilya-kiselev-1920x1080.webp", thumbnailUrl: "/media/irkutsk-classical-facade-ilya-kiselev-800x600.webp", imageAlt: "Светлый фасад с колоннами в Иркутске", relatedArticles: [], relatedRoutes: [] },
  { id: "portfolio-alena-wooden-street", slug: "irkutsk-alena-wooden-street-anna-samoilova", title: "Алёна Ямщикова среди деревянной архитектуры", description: "Портрет автора проекта в городской среде.", category: "people", photoType: "modern", place: "Иркутск", authorName: "Анна Самойлова", rightsType: "user_permission", imageUrl: "/media/irkutsk-alena-wooden-street-anna-samoilova-1920x1080.webp", thumbnailUrl: "/media/irkutsk-alena-wooden-street-anna-samoilova-800x600.webp", imageAlt: "Алёна Ямщикова у деревянного фасада в Иркутске", relatedArticles: [], relatedRoutes: [] },
];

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

import { getPublicPress } from "@/lib/public-press";
import { PassportMediaSection } from "@/components/passport/passport-media";
export default async function SoftHeritageHomePage() {
  const [settings, photo, cmsPhotos, stories, press] = await Promise.all([
    getSiteSettings(), getHomeHeroPhoto(), getFeaturedPhotos(12), getFeaturedExploreMaterials(3), getPublicPress(),
  ]);
  const freshness=settings.homeFreshnessEnabled ? await (await import("@/lib/home-freshness/server")).getHomeFreshness() : null;
  const shownArticleHrefs=new Set(freshness?.cards.filter(card=>card.kind==="article").map(card=>card.canonicalHref));
  const shownPressUrls=new Set(freshness?.cards.filter(card=>card.kind==="press").map(card=>card.originalHref));
  const remainingPress=press.items.filter(item=>!shownPressUrls.has(publicMediaCreditUrl(item.url)));
  const storiesWithCredits = await Promise.all(stories.filter(material=>!shownArticleHrefs.has("/explore/"+material.slug)).map(async material => ({
    material, photo: material.coverMediaId ? await getPhotoByMediaId(material.coverMediaId) : null,
  })));
  const icons = [MapPinned, CalendarDays, Compass, GraduationCap, BookOpen, NotebookTabs];
  const heroCtas = getHomeCtas("home-hero", settings.homeCtas);
  const primaryHref = heroCtas.find((cta) => cta.label === "Выбрать экскурсию")?.href ?? "/map?filter=guided";
  const hero = photo?.imageUrl && !photo.imageUrl.includes("map-preview.svg") ? photo : verifiedHeroPhoto;
  const heroCrop = hero === photo ? photo?.editorialCrop : undefined;
  const image = heroCrop && photo?.originalImageUrl ? photo.originalImageUrl : hero.imageUrl;
  const heroAssetUrls = new Set([hero.imageUrl, photo?.thumbnailUrl].filter(Boolean));
  const previewPhotos = cmsPhotos.filter((item) =>
    item.imageUrl &&
    !item.imageUrl.includes("map-preview.svg") &&
    !item.thumbnailUrl.includes("map-preview.svg") &&
    item.slug !== hero.slug &&
    !heroAssetUrls.has(item.imageUrl) &&
    !heroAssetUrls.has(item.thumbnailUrl)
  );
  const gallerySource = previewPhotos.length ? previewPhotos : approvedProjectPhotos;
  const uniqueGalleryPhotos = gallerySource.filter((item, index, list) =>
    list.findIndex((candidate) => candidate.id === item.id || candidate.imageUrl === item.imageUrl || candidate.thumbnailUrl === item.thumbnailUrl) === index
  ).slice(0, 5);
  const galleryPhotos = uniqueGalleryPhotos.map((item) => ({
    ...item,
    title: formatRussianText(item.title),
    imageAlt: formatRussianText(item.imageAlt),
    description: formatRussianText(item.description),
    place: item.place ? formatRussianText(item.place) : undefined,
    authorName: item.authorName ? formatRussianText(item.authorName) : undefined,
  }));
  const authorPhoto = settings.authorPhotoUrl && !settings.authorPhotoUrl.endsWith("founder-portrait.svg")
    ? settings.authorPhotoUrl
    : "/media/irkutsk-alena-blue-sky-anna-samoilova-800x600.webp";
  const authorPhotoCredit = settings.authorPhotoUrl && !settings.authorPhotoUrl.endsWith("founder-portrait.svg")
    ? settings.authorPhotoCredit
    : "Анна Самойлова";

  const renderStory = ({ material, photo: credit }: (typeof storiesWithCredits)[number], lead = false) => (
    <article className={lead ? `${styles.story} ${styles.leadStory}` : styles.story} key={material.slug}>
      {material.coverUrl && <figure>
        <Link href={`/explore/${material.slug}`} aria-label={material.title} tabIndex={-1}>
          <Image src={material.coverUrl} {...editorialCropProps(material.editorialCrop)} alt={credit?.imageAlt || material.title} fill sizes="(max-width: 700px) 100vw, 50vw" />
        </Link>
        {credit && <figcaption className="photo-credit-overlay"><PhotoCredit author={credit.authorName} sourceLabel={credit.sourceName} sourceUrl={credit.sourceUrl}
          license={credit.licenseText} photoTitle={getPhotoArtifactAttribution(credit.slug)?.sourceTitle || credit.title}
          modification={getPhotoArtifactAttribution(credit.slug)?.modificationNote || "Изображение кадрировано для отображения на сайте."} /></figcaption>}
      </figure>}
      <div className={styles.storyCopy}>
        <p className={styles.eyebrow}>{exploreCategoryLabel(material.category)}{material.readTime ? ` · ${material.readTime} мин` : ""}</p>
        <h3><Link href={`/explore/${material.slug}`}>{material.title}</Link></h3>
        {material.subtitle && <span className="e5-story-deck">{material.subtitle}</span>}
        {material.excerpt && <p>{material.excerpt}</p>}
      </div>
    </article>
  );

  return (
    <div className={`${styles.creativeRoot} creative-foundation-page`}>
      <div id="prototype-content" className={styles.fullHome}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.heroCopy}>
            <p className={styles.heroKicker}><ManagedText field="home_hero_eyebrow" /></p>
            <h1 id="hero-title"><ManagedText field="home_hero_title" /></h1>
            <p className={styles.heroLead}><ManagedText field="home_hero_subtitle" /></p>
            <div className={styles.heroActions}>
              <ActionLink className={styles.primaryButton} href={primaryHref} label="Выбрать экскурсию" />
              <ActionLink className={styles.secondaryButton} href="/explore" label="Исследовать город" variant="secondary" />
            </div>
          </div>
          <figure className={styles.heroPhoto}>
            <Image src={image} alt={hero.imageAlt} fill priority sizes="(max-width: 600px) 58rem, (max-width: 820px) 54rem, (max-width: 1390px) 100vw, 1278px" className="image-art-crop" style={imagePositionStyle(getPhotoArtPosition(hero.slug))} {...editorialCropProps(heroCrop)} />
            <figcaption>
              <PhotoCredit author={hero.authorName} sourceLabel={hero === photo ? photo?.sourceName : undefined}
                sourceUrl={hero === photo ? photo?.sourceUrl : undefined} license={hero === photo ? photo?.licenseText : undefined}
                photoTitle={hero.title} modification={hero === photo && photo?.rightsType === "licensed" ? getPhotoArtifactAttribution(hero.slug)?.modificationNote || "Изображение кадрировано для отображения на сайте." : undefined} />
            </figcaption>

          </figure>
        </section>

        {settings.homeFreshnessEnabled&&(<section className={styles.about+" "+styles.aboutCompact} aria-label="О проекте">
          <AuthorBlock
            name={settings.authorName}
            role={settings.authorRole}
            shortText={settings.authorShortText}
            photoUrl={authorPhoto}
            editorialCrop={settings.authorEditorialCrop}
            photoCredit={authorPhotoCredit}
          />
        </section>)}
        {freshness&&<HomeFreshness cards={freshness.cards}/>}
        <section className={styles.scenarios} id="scenarios" aria-labelledby="scenario-title">
          <div className={styles.sectionHeading}>
            <h2 id="scenario-title"><ManagedText field="home_scenario_heading" /></h2>
            <div className="flex flex-wrap gap-3">
              <Link className="sh-button sh-button--secondary" href="/discover/guest">Для гостей города</Link>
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

        {storiesWithCredits.length > 0 && (
          <section aria-labelledby="home-stories" className={styles.stories}>
            <p className={styles.eyebrow}><ManagedText field="home_editorial_eyebrow" /></p>
            <div className={styles.sectionHeading}><h2 id="home-stories"><ManagedText field="home_editorial_heading" /></h2><Link href="/explore">Все материалы</Link></div>
            <div className={styles.storyGrid}>
              {renderStory(storiesWithCredits[0], true)}
              {storiesWithCredits.length > 1 && <div className={styles.sideStories}>
                {storiesWithCredits.slice(1).map((story) => renderStory(story))}
              </div>}
            </div>
          </section>
        )}

        {!settings.homeFreshnessEnabled&&(<section className={styles.about} aria-label="О проекте">
          <AuthorBlock
            name={settings.authorName}
            role={settings.authorRole}
            shortText={settings.authorShortText}
            photoUrl={authorPhoto}
            editorialCrop={settings.authorEditorialCrop}
            photoCredit={authorPhotoCredit}
          />
        </section>)}

        <section className={styles.photos} aria-labelledby="photos-title">
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}><ManagedText field="home_photos_eyebrow" /></p>
            <h2 id="photos-title"><ManagedText field="home_photo_heading" /></h2>
            <p><ManagedText field="home_softheritageho_01" /></p>
          </div>
          <EditorialPhotoGrid photos={galleryPhotos} columns={4} homeComposition linkPhotos={previewPhotos.length > 0} className={styles.gallery} />
          <Link className={styles.galleryLink} href="/explore/photos">Смотреть фотоархив</Link>
        </section>

        <PlacesPreviewSection className={styles.places} />

        <section className={styles.passport} aria-label="Паспорт путешественника"><p className={styles.eyebrow}><ManagedText field="home_passport_eyebrow" /></p><h2><ManagedText field="home_passport_heading" /></h2><ActionLink className={styles.passportAction} href="/passport" label="Открыть паспорт" /></section>

        <section className={styles.souvenirs} aria-label="Иркутский мерч и сувениры">
          <SouvenirsPreviewSection copy={settings.homeCopy} />
        </section>

        <div className={styles.baikal}>
          <HomeTopicSection
            {...settings.homeTopics.baikal}
            ctaLabel="Обсудить поездку на Байкал"
            href="/contact?intent=baikal&sourceBlock=baikal#lead-form"
          />
        </div>

        <section className={styles.businessLinks} aria-label="Другие направления">
          <p>Для особых задач</p>
          <div><Link href="/business?taskType=corporate_event&sourceBlock=home-business#business-form">Корпоративные программы</Link><Link href="/contact?intent=walk&sourceBlock=home-birthday#lead-form">День рождения в Иркутске</Link><Link href="/business?taskType=delegation&sourceBlock=home-business#business-form">Приём делегации</Link><Link href="/business?taskType=consulting&sourceBlock=home-business#business-form">Консультация</Link><Link href="/passport">Паспорт путешественника</Link></div>
        </section>

        <PassportMediaSection enabled items={remainingPress} mode="home"/>
        <section className={styles.finalCta} aria-labelledby="final-title">
          <p className={styles.eyebrow}><ManagedText field="home_final_eyebrow" /></p><h2 id="final-title"><ManagedText field="home_final_heading" /></h2>
          <div><ActionLink className={styles.finalPrimary} href={primaryHref} label="Выбрать экскурсию" /><ActionLink className={styles.finalSecondary} href="/contact" label="Связаться с Алёной" variant="secondary" /></div>
        </section>
      </div>
    </div>
  );
}
