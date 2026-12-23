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
import { getPhotoLicenseHref } from "@/lib/photo-license";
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
  { id: "portfolio-wood-carving", slug: "irkutsk-wood-carving-detail-ilya-kiselev", title: "Резная деталь деревянного Иркутска", description: "Архитектурная деталь, снятая в Иркутске.", category: "wooden", photoType: "detail", place: "Иркутск", authorName: "Илья Киселёв", rightsType: "user_permission", imageUrl: "/media/irkutsk-wood-carving-detail-ilya-kiselev-1920x1080.webp", thumbnailUrl: "/media/irkutsk-wood-carving-detail-ilya-kiselev-800x600.webp", imageAlt: "Резной деревянный архитектурный элемент в Иркутске", relatedArticles: [], relatedRoutes: [] },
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

export default async function SoftHeritageHomePage() {
  const [settings, photo, cmsPhotos, stories] = await Promise.all([
    getSiteSettings(), getHomeHeroPhoto(), getFeaturedPhotos(12), getFeaturedExploreMaterials(3),
  ]);
  const storiesWithCredits = await Promise.all(stories.map(async material => ({
    material, photo: material.coverMediaId ? await getPhotoByMediaId(material.coverMediaId) : null,
  })));
  const icons = [MapPinned, CalendarDays, Compass, GraduationCap, BookOpen, NotebookTabs];
  const heroCtas = getHomeCtas("home-hero", settings.homeCtas);
  const primaryHref = heroCtas.find((cta) => cta.label === "Выбрать экскурсию")?.href ?? "/map?filter=guided";
  const hero = photo?.imageUrl && !photo.imageUrl.includes("map-preview.svg") ? photo : verifiedHeroPhoto;
  const image = hero.imageUrl;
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

  return (
    <div className={`${styles.creativeRoot} creative-foundation-page`}>
      <div id="prototype-content" className={styles.fullHome}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.heroCopy}>
            <p className={styles.heroKicker}>Авторский навигатор по городу</p>
            <h1 id="hero-title">{formatRussianText("Здесь про любовь к Иркутску")}</h1>
            <p className={styles.heroLead}>{formatRussianText("Откройте город через судьбы людей, архитектуру, забытые истории и авторские экскурсии. Увидьте Иркутск, который не раскрывают обычные путеводители.")}</p>
            <div className={styles.heroActions}>
              <ActionLink className={styles.primaryButton} href={primaryHref} label="Выбрать экскурсию" />
              <ActionLink className={styles.secondaryButton} href="/explore" label="Исследовать город" variant="secondary" />
            </div>
          </div>
          <figure className={styles.heroPhoto}>
            <Image src={image} alt={hero.imageAlt} fill priority sizes="(max-width: 600px) 58rem, (max-width: 820px) 54rem, (max-width: 1390px) 100vw, 1278px" className="image-art-crop" style={imagePositionStyle(getPhotoArtPosition(hero.slug))} />
            <figcaption>
              <span>{formatRussianText(hero.title)}</span>
              {hero.authorName ? <span>Фото: {formatRussianText(hero.authorName)}{photo?.sourceUrl && hero === photo ? <> · <a href={photo.sourceUrl} target="_blank" rel="noreferrer">источник</a></> : null}</span> : null}
              {hero === photo && photo?.rightsType === "licensed" && photo.licenseText ? <span>{formatRussianText(photo.licenseText)}</span> : null}
            </figcaption>

          </figure>
        </section>

        <section className={styles.scenarios} id="scenarios" aria-labelledby="scenario-title">
          <div className={styles.sectionHeading}>
            <h2 id="scenario-title">{formatRussianText("Что вы хотите сделать?")}</h2>
            <div className="flex flex-wrap gap-3">
              <Link className="sh-button sh-button--secondary" href="/discover/guest">Для гостей города</Link>
              <Link className="sh-button sh-button--secondary" href="/discover/local">Для иркутян</Link>
            </div>
          </div>
          <div className={styles.scenarioGrid}>
            {scenarios.map((scenario,index) => {const Icon=icons[index]; return <Link id={scenario.anchorId} className={`${styles.scenarioCard} sh-card`} href={scenario.href} key={scenario.tag}>
              <span className={styles.scenarioNumber}><Icon size={22} strokeWidth={1.6} aria-hidden="true" /></span>
              <span className={styles.scenarioText}><strong>{formatRussianText(scenario.title)}</strong><small>{formatRussianText(scenario.description)}</small></span>
            </Link>})}
          </div>
        </section>

        {storiesWithCredits.length > 0 && (
          <section aria-labelledby="home-stories" className={styles.stories}>
            <p className={styles.eyebrow}>Исследовать</p>
            <div className={styles.sectionHeading}><h2 id="home-stories">Город стоит того, чтобы узнать его ближе</h2><Link href="/explore">Все материалы</Link></div>
            <div className={styles.storyGrid}>{storiesWithCredits.map(({ material, photo: credit }) => (
              <article className={styles.story} key={material.slug}>
                {material.coverUrl && <figure><Link href={`/explore/${material.slug}`} aria-label={material.title} tabIndex={-1}><Image src={material.coverUrl} alt={credit?.imageAlt || material.title} fill sizes="(max-width: 700px) 100vw, 50vw" /></Link>
                {credit && <figcaption>{credit.authorName && <>Фото: {credit.authorName} </>}{credit.sourceUrl && <a href={credit.sourceUrl} target="_blank" rel="noreferrer">{credit.sourceName || "Источник"}</a>}{credit.rightsType === "licensed" && credit.licenseText && <> · <a href={getPhotoLicenseHref(credit.licenseText) || credit.sourceUrl} rel="license noreferrer">{credit.licenseText}</a></>}</figcaption>}</figure>}
                <div className={styles.storyCopy}><p className={styles.eyebrow}>{exploreCategoryLabel(material.category)}{material.readTime ? ` · ${material.readTime} мин` : ""}</p><h3><Link href={`/explore/${material.slug}`}>{material.title}</Link></h3>{material.excerpt && <p>{material.excerpt}</p>}</div>
              </article>))}</div>
          </section>
        )}

        <section className={styles.about} aria-label="О проекте">
          <AuthorBlock
            name={settings.authorName}
            role={settings.authorRole}
            shortText={settings.authorShortText}
            photoUrl={authorPhoto}
            photoCredit={authorPhotoCredit}
          />
        </section>

        <section className={styles.photos} aria-labelledby="photos-title">
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>Авторский фотоархив</p>
            <h2 id="photos-title">Фото Иркутска</h2>
            <p>Городские виды, детали деревянной архитектуры и люди, которые создают его сегодняшний образ.</p>
          </div>
          {previewPhotos.length ? (
            <EditorialPhotoGrid photos={galleryPhotos} columns={4} homeComposition className={styles.gallery} />
          ) : (
            <div className={styles.galleryFallback}>
              <div className={styles.gallery}>
              {galleryPhotos.map((item) => <figure className={styles.fallbackPhoto} key={item.id}>
                <div><Image src={item.thumbnailUrl} alt={item.imageAlt} fill sizes="(max-width: 700px) 50vw, 25vw" /></div>
              </figure>)}
              </div>
              <ul className="sh-home-gallery-attributions" aria-label="Авторство и условия использования фотографий">
                {galleryPhotos.slice(0, 5).map((item) => <li key={item.id}><strong>{item.title}</strong><span>{item.authorName ? <>Фото: {item.sourceUrl ? <a href={item.sourceUrl} target="_blank" rel="noreferrer">{item.authorName}</a> : item.authorName}</> : item.sourceName ? `Источник: ${item.sourceName}` : "Авторство не указано"}</span>{item.authorName && item.sourceName && <span>Источник: {item.sourceUrl ? <a href={item.sourceUrl} target="_blank" rel="noreferrer">{item.sourceName}</a> : item.sourceName}</span>}{item.rightsType === "licensed" && item.licenseText && <span>Лицензия: {getPhotoLicenseHref(item.licenseText) ? <a href={getPhotoLicenseHref(item.licenseText)} target="_blank" rel="license noreferrer">{item.licenseText}</a> : item.licenseText}</span>}</li>)}
              </ul>
            </div>
          )}
          <Link className={styles.galleryLink} href="/explore/photos">Смотреть фотоархив</Link>
        </section>

        <PlacesPreviewSection className={styles.places} />

        <section className={styles.passport} aria-label="Паспорт путешественника"><div><p className={styles.eyebrow}>Путешествуйте в своём темпе</p><h2>Паспорт путешественника</h2></div><ActionLink href="/passport" label="Открыть паспорт" /></section>

        <section className={styles.souvenirs} aria-label="Иркутский мерч и сувениры">
          <SouvenirsPreviewSection copy={settings.homeCopy} />
        </section>

        <section className={styles.baikal} aria-label="Байкал из Иркутска">
          <HomeTopicSection
            {...settings.homeTopics.baikal}
            ctaLabel="Обсудить поездку на Байкал"
            href="/contact?intent=baikal&sourceBlock=baikal#lead-form"
          />
        </section>

        <section className={styles.businessLinks} aria-label="Другие направления">
          <p>Для особых задач</p>
          <div><Link href="/business?taskType=corporate_event&sourceBlock=home-business#business-form">Корпоративные программы</Link><Link href="/contact?intent=walk&sourceBlock=home-birthday#lead-form">День рождения в Иркутске</Link><Link href="/business?taskType=delegation&sourceBlock=home-business#business-form">Приём делегации</Link><Link href="/business?taskType=consulting&sourceBlock=home-business#business-form">Консультация</Link><Link href="/passport">Паспорт путешественника</Link></div>
        </section>

        <section className={styles.finalCta} aria-labelledby="final-title">
          <p className={styles.eyebrow}>До встречи в городе</p><h2 id="final-title">{formatRussianText("Готовы гулять и узнавать город?")}</h2>
          <div><ActionLink className={styles.finalPrimary} href={primaryHref} label="Выбрать экскурсию" /><ActionLink className={styles.finalSecondary} href="/contact" label="Связаться с Алёной" variant="secondary" /></div>
        </section>
      </div>
    </div>
  );
}
