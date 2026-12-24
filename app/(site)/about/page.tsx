import { ManagedText } from "@/components/cms/managed-text";
import { formatRussianText } from "@/lib/typography/russian";
import { sectionMetadata } from "@/lib/seo-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CityImage } from "@/components/visual/city-image";
import { CityDetailCard } from "@/components/visual/city-detail-card";
import { VisualQuoteBlock } from "@/components/visual/visual-quote-block";
import { Separator } from "@/components/ui/separator";
import { resolveVisualImage } from "@/lib/visual-assets";
import { BRAND } from "@/lib/brand-constants";
import { ContactCtaSection } from "@/components/contact/contact-cta-section";
import { CTA, assistWalkHref } from "@/lib/cta-constants";
import { getSiteSettings } from "@/lib/site-settings";
import { getFeaturedExploreMaterials } from "@/lib/explore";
import { ExploreMaterialCard } from "@/components/explore/explore-material-card";
import { LexicalContent } from "@/components/cms/lexical-content";

// The release is built against an empty disposable database, not the live publication set.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  return sectionMetadata("/about", {
    title: settings.aboutSeoTitle,
    description: settings.aboutSeoDescription,
    alternates: { canonical: "/about" },
  });
}

export default async function AboutPage() {
  const [settings, featured] = await Promise.all([
    getSiteSettings(),
    getFeaturedExploreMaterials(3),
  ]);

  const portrait = resolveVisualImage({
    coverUrl: settings.authorPhotoUrl || "/media/irkutsk-alena-blue-sky-anna-samoilova-800x600.webp",
    fallback: "author",
    alt: settings.authorName || BRAND.authorName,
    place: "Иркутск",
  });

  const authorName = settings.authorName || BRAND.authorName;

  return (
    <div className="pt-24 sh-template" data-sh-template="about">
      <section className="py-20 lg:py-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 lg:gap-24 items-start">
            <div className="lg:sticky lg:top-32">
              <CityImage
                src={portrait.src}
                editorialCrop={settings.authorEditorialCrop}
                alt={portrait.alt}
                aspectRatio="3/4"
                sizes="(max-width: 1024px) 100vw, 50vw"
                priority
                className="border border-border city-card"
                rounded
                caption={authorName}
                preserveCaption
                credit={settings.authorPhotoCredit || (!settings.authorPhotoUrl ? "Анна Самойлова" : undefined)}
                place="Иркутск"
              />
              <div className="mt-6">
                <p className="font-medium">{authorName}</p>
                <p className="text-sm text-muted-foreground">
                  {settings.authorRole || BRAND.authorRole}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-12">
              <div>
                <p className="type-eyebrow text-muted-foreground mb-6">
                  <ManagedText field="about_about_01" />
                </p>
                <h1 className="sr-only">О проекте - манифест «Полезно про Иркутск»</h1>
                <VisualQuoteBlock
                  quote={settings.aboutCopy.quote}
                />

                {settings.aboutManifesto ? (
                  <LexicalContent
                    data={settings.aboutManifesto}
                    className="prose-editorial text-foreground/80"
                  />
                ) : (
                  <div className="prose-editorial text-foreground/80">
                    <p>
                      {formatRussianText("Меня зовут Алёна Ямщикова. Я создаю авторские экскурсии по Иркутску и программы для бизнеса, чтобы знакомить гостей не только с главными ориентирами, но и с историей города.")}
                    </p>
                    <p>
                      {formatRussianText("«Полезно про Иркутск» - мой авторский навигатор: маршруты, экскурсионные предложения и материалы о городе. В центре каждой прогулки - сам Иркутск, его архитектура и контекст.")}
                    </p>
                    <p>
                      {formatRussianText("Для меня знакомство с городом - это встреча с местом, его историей и людьми. Поэтому программы и экскурсии я подбираю под формат и задачу гостей.")}
                    </p>
                    {(settings.authorShortText || BRAND.authorShortText) && (
                      <p className="text-foreground">
                        {settings.authorShortText || BRAND.authorShortText}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <Separator />

              <div>
                <h2 className="type-h2 text-foreground mb-8"><ManagedText field="about_about_02" /></h2>
                <div className="flex flex-col gap-8">
                  {settings.aboutCopy.values.map((value, index) => (
                    <div key={value.id} className="flex gap-6">
                      <span className="type-meta text-muted-foreground/50 tabular-nums shrink-0">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div>
                        <p className="type-ui-label text-foreground mb-2">
                          {formatRussianText(value.title)}
                        </p>
                        <p className="type-body-sm text-muted-foreground">
                          {formatRussianText(value.text)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <Separator />

              <div className="grid sm:grid-cols-2 gap-4">
                <CityDetailCard
                  meta="Деталь города"
                  title="Деревянный Иркутск" titleField="about_wooden_title" descriptionField="about_wooden_subtitle"
                  description={formatRussianText("Резные наличники, трамваи и дворы-проходняки - то, что редко попадает в открытки.")}
                />
                <CityDetailCard
                  meta="Деталь города"
                  title="Слои истории" titleField="about_layers_title" descriptionField="about_layers_subtitle"
                  description={formatRussianText("Декабристы, советский авангард и современная жизнь - в одном городе, без упрощений.")}
                />
              </div>

              <Separator />

              <div className="flex flex-col sm:flex-row flex-wrap gap-4">
                <Link
                  href={CTA.mapExplore.href}
                  className="inline-flex h-12 items-center justify-center gap-2 border border-border px-8 text-sm font-medium hover:bg-muted transition-colors duration-200"
                >
                  {formatRussianText(CTA.mapExplore.label)}
                </Link>
                <Link
                  href={assistWalkHref("about")}
                  className="inline-flex h-12 items-center justify-center gap-2 bg-foreground text-primary-foreground px-8 type-button hover:bg-foreground/90 transition-colors duration-200 group"
                >
                  {formatRussianText(CTA.assist.label)}
                  <ArrowRight
                    size={14}
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  />
                </Link>
                <Link
                  href={CTA.b2bNav.href}
                  className="inline-flex h-12 items-center justify-center px-8 text-sm font-medium border border-border hover:bg-muted transition-colors duration-200"
                >
                  {formatRussianText(CTA.b2bNav.label)}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {featured.length > 0 ? (
        <section
          className="pb-20 lg:pb-28"
          aria-labelledby="about-explore-heading"
        >
          <div className="mx-auto max-w-7xl px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div>
                <p className="type-eyebrow text-muted-foreground mb-3">
                  <ManagedText field="about_about_03" />
                </p>
                <h2
                  id="about-explore-heading"
                  className="type-h2 text-foreground"
                >
                  <ManagedText field="about_about_04" />
                </h2>
              </div>
              <Link
                href="/explore"
                className="inline-flex items-center gap-2 text-sm font-medium hover:opacity-80"
              >
                Все материалы
                <ArrowRight size={14} />
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
              {featured.map((material) => (
                <ExploreMaterialCard key={material.id} material={material} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <ContactCtaSection
        variant="about"
        sourceType="about"
        sourceBlock="about-bottom"
      />
    </div>
  );
}
