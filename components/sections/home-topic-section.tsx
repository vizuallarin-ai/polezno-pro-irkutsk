import Image from "next/image";
import Link from "next/link";
import type { HomeTopic } from "@/lib/home-content";

type HomeTopicSectionProps = HomeTopic & {
  href: string;
  external?: boolean;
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
}: HomeTopicSectionProps) {
  if (!visible || !href) return null;

  const action = external ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="cta-label type-button mt-6 inline-flex items-center gap-2"
    >
      {ctaLabel}
    </a>
  ) : (
    <Link
      href={href}
      className="cta-label type-button mt-6 inline-flex items-center gap-2"
    >
      {ctaLabel}
    </Link>
  );

  return (
    <section
      id={id}
      className={photo
        ? "section-pad mx-auto grid max-w-7xl gap-8 px-6 text-left lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.9fr)] lg:items-center lg:gap-16 lg:px-8"
        : "section-pad mx-auto flex max-w-4xl flex-col items-center gap-6 px-6 text-center"
      }
      aria-labelledby={`${id}-heading`}
    >
      <div className={photo ? "min-w-0" : "min-w-0 w-full max-w-3xl"}>
        <h2 id={`${id}-heading`} className="type-section-title text-balance">
          {title}
        </h2>
        {description ? (
          <p className="type-lead mt-6 max-w-2xl text-pretty">{description}</p>
        ) : null}
        {body ? (
          <p className="type-body mt-4 max-w-2xl whitespace-pre-line text-pretty text-muted-foreground">
            {body}
          </p>
        ) : null}
        {id === "baikal" && (
          <div className="type-body mt-5 max-w-2xl space-y-3 text-pretty">
            <p>Если хотите совместить знакомство с Иркутском и поездку к озеру, начните с дат. Сколько времени вы готовы провести в дороге, что важнее увидеть, будут ли с вами дети?</p>
            <p>Укажите размер группы и пожелания в форме. Алёна свяжется с вами, чтобы обсудить программу и уточнить детали.</p>
          </div>
        )}
        {relatedMaterials.length > 0 ? (
          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 max-lg:justify-center">
            {relatedMaterials.map((material) => (
              <li key={`${material.type}:${material.href}`}>
                <Link
                  className="type-body-sm text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                  href={material.href}
                >
                  {material.title}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        {action}
      </div>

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
          </div>
          {photo.credit || photo.licenseText ? (
            <figcaption className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
              {photo.credit ? (
                photo.creditHref ? (
                  <a href={photo.creditHref} target="_blank" rel="noopener noreferrer">
                    Автор фото: {photo.credit}
                  </a>
                ) : (
                  `Автор фото: ${photo.credit}`
                )
              ) : null}
              {photo.credit && photo.licenseText ? " · " : null}
              {photo.licenseText ? (
                photo.licenseHref ? (
                  <a href={photo.licenseHref} target="_blank" rel="license noreferrer">
                    {photo.licenseText}
                  </a>
                ) : (
                  photo.licenseText
                )
              ) : null}
            </figcaption>
          ) : null}
        </figure>
      ) : null}
    </section>
  );
}
