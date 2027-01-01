import { formatRussianText } from "@/lib/typography/russian";
import { PhotoCredit } from "@/components/visual/photo-credit";
import Image from "next/image";
import Link from "next/link";
import type { HomeTopic } from "@/lib/home-content";

type HomeTopicSectionProps = HomeTopic & {
  href: string;
  external?: boolean;
  editorialLayout?: boolean;
};

export function HomeTopicSection({
  id,
  title,
  description,
  body,
  ctaLabel,
  visible,
  photo,
  relatedMaterials,
  href,
  external = false,
  editorialLayout = false,
}: HomeTopicSectionProps) {
  if (!visible || !href) return null;

  const action = external ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="sh-button home-topic-action"
    >
      {ctaLabel}
    </a>
  ) : (
    <Link
      href={href}
      className="sh-button home-topic-action"
    >
      {ctaLabel}
    </Link>
  );

  const extraBaikalCopy = id === "baikal" ? (
          <div className="type-body mt-5 max-w-2xl space-y-3 text-pretty">
            <p>{formatRussianText("Если хотите совместить знакомство с Иркутском и поездку к озеру, начните с дат. Сколько времени вы готовы провести в дороге, что важнее увидеть, будут ли с вами дети?")}</p>
            <p>{formatRussianText("Укажите размер группы и пожелания в форме. Алёна свяжется с вами, чтобы обсудить программу и уточнить детали.")}</p>
          </div>
  ) : null;

  return (
    <section
      id={id}
      data-layout={editorialLayout ? (photo ? "editorial-split" : "editorial-compact") : photo ? "split" : "centered"}
      className={editorialLayout ? "home-topic-editorial" : photo
        ? "section-pad mx-auto grid max-w-7xl gap-8 px-6 text-left lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.9fr)] lg:items-center lg:gap-16 lg:px-8"
        : "section-pad mx-auto flex max-w-4xl flex-col items-center gap-6 px-6 text-center"
      }
      aria-labelledby={`${id}-heading`}
    >
      <div className={editorialLayout ? "min-w-0 home-topic-copy" : photo ? "min-w-0" : "min-w-0 w-full max-w-3xl"}>
        <h2 id={`${id}-heading`} className="type-section-title text-balance">
          {title}
        </h2>
        {id === "baikal" && (
          <>
            <p className="type-body-sm mt-2">(Листвянка, Тальцы)</p>
            <div className="type-body mt-4 max-w-2xl">
              <p id="baikal-options-title" className="font-semibold">Варианты поездки:</p>
              <ul aria-labelledby="baikal-options-title" className="mt-2 list-disc space-y-2 pl-5 text-pretty">
                <li>индивидуальная поездка с трансфером (до 3 человек)</li>
                <li>сопровождение групп и корпоративных партнеров</li>
                <li>составление индивидуального маршрута для вашей самостоятельной поездки</li>
              </ul>
            </div>
          </>
        )}
        {description ? (
          <p className="type-lead mt-6 max-w-2xl text-pretty">{description}</p>
        ) : null}
        {body ? (
          <p className="type-body mt-4 max-w-2xl whitespace-pre-line text-pretty text-muted-foreground">
            {body}
          </p>
        ) : null}
        {(!editorialLayout || photo) && extraBaikalCopy}
        {relatedMaterials.length > 0 ? (
          <ul className={editorialLayout ? "mt-4 flex flex-wrap gap-2" : "mt-5 flex flex-wrap gap-x-5 gap-y-2 max-lg:justify-center"}>
            {relatedMaterials.map((material) => (
              <li key={`${material.type}:${material.href}`}>
                <Link
                  className={editorialLayout ? "sh-button cta-on-dark-secondary" : "type-body-sm text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"}
                  href={material.href}
                >
                  {material.title}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        {(!editorialLayout || photo) && action}
      </div>
      {editorialLayout && !photo && <div className="min-w-0 home-topic-support">{extraBaikalCopy}{action}</div>}

      {photo ? (
        <figure className="min-w-0">
          <div className="relative aspect-[4/3] overflow-hidden rounded-sm bg-muted">
            <Image
              src={photo.url}
              alt={photo.alt}
              fill
              sizes="(max-width: 1023px) 100vw, 45vw"
              className="object-cover"
            />
            {(photo.credit || photo.licenseText || photo.creditHref) && <PhotoCredit className="photo-credit-overlay" author={photo.credit} sourceUrl={photo.creditHref} license={photo.licenseText} licenseUrl={photo.licenseHref} modification={photo.licenseText ? "Изображение кадрировано для отображения на сайте." : undefined} />}
          </div>
        </figure>
      ) : null}
    </section>
  );
}
