import { headingByDefault } from "@/lib/public-headings";
import { ManagedText } from "@/components/cms/managed-text";
import { formatRussianText } from "@/lib/typography/russian";
import { sectionMetadata } from "@/lib/seo-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { RelatedMaterialLink, RelatedMaterialLinks } from "@/components/design-system/related-material-links";
import { PrelaunchState } from "@/components/prelaunch/prelaunch-state";
import { ArrowRight, MapPin, Package, Users } from "lucide-react";
import { ProductCard } from "@/components/souvenirs/product-card";
import { MakerCard } from "@/components/souvenirs/maker-card";
import {
  getPublishedMakers,
  getPublishedProducts,
} from "@/lib/souvenirs";
import { SOUVENIR_CATEGORY_FILTERS } from "@/lib/souvenirs";
import { ContactCtaSection } from "@/components/contact/contact-cta-section";
import { CTA, buildContactHref } from "@/lib/cta-constants";
import { robotsForContentPresence } from "@/lib/seo/robots-policy";

// The release is built against an empty disposable database, not the live publication set.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const [products, makers] = await Promise.all([
    getPublishedProducts(),
    getPublishedMakers(),
  ]);
  const hasContent = products.length > 0 || makers.length > 0;
  return sectionMetadata("/souvenirs", {
    title: "Сувениры Иркутска - коллекция «Полезно про Иркутск»",
    description:
      "Коллекция сувениров и локальных изделий проекта «Полезно про Иркутск».",
    alternates: { canonical: "/souvenirs" },
    robots: robotsForContentPresence(hasContent),
    openGraph: {
      title: "Сувениры Иркутска - коллекция «Полезно про Иркутск»",
      description:
        "Сувениры и изделия иркутских мастеров с историей города.",
      url: "/souvenirs",
    },
  });
}

export default async function SouvenirsPage() {
  const [products, makers] = await Promise.all([
    getPublishedProducts(),
    getPublishedMakers(),
  ]);

  const ownMerch = products.filter((p) => p.isOwnMerch);

  return (
    <div className="pt-24 sh-template" data-sh-template="souvenirs">
      <section className={products.length ? "sh-store-hero border-b border-border py-16 lg:py-24" : "border-b border-border py-8 lg:py-14"}>
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-4">
            Сувениры
          </p>
          <h1 className="type-page-title text-foreground mb-6 max-w-3xl">
            <ManagedText field="souvenirs_souvenirs_01" />
          </h1>
          <p className="text-muted-foreground max-w-2xl leading-relaxed mb-8">
            <ManagedText field="souvenirs_souvenirs_02" /> {!products.length && formatRussianText("Товары пока не опубликованы. Можно уточнить наличие или предложить свою работу.")}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href={buildContactHref({
                intent: "souvenir",
                sourceBlock: "souvenirs-hero",
              })}
              className="inline-flex h-11 min-h-[44px] items-center gap-2 bg-foreground text-primary-foreground px-6 text-sm font-medium hover:bg-foreground/90"
            >
              {formatRussianText(CTA.souvenirPrelaunch.label)}
              <ArrowRight size={14} />
            </Link>
            <Link
              href="/souvenirs/submit-maker"
              className="inline-flex h-11 min-h-[44px] items-center gap-2 border border-border px-6 text-sm font-medium hover:bg-muted"
            >
              Стать мастером в каталоге
            </Link>
          </div>
        </div>
      </section>

      <section className="border-b border-border bg-muted/20">
        <div className="mx-auto max-w-7xl px-6 lg:px-8 py-14 lg:py-16">
          <h2 className="text-xl font-medium mb-8"><ManagedText field="souvenirs_souvenirs_03" /></h2>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="border border-border bg-background p-6 lg:p-8">
              <Package size={20} className="text-baikal mb-4" />
              <h3 className="text-lg font-medium mb-3"><ManagedText field="souvenirs_souvenirs_04" /></h3>
              <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                <ManagedText field="souvenirs_souvenirs_05" />
              </p>
              <p className="text-xs text-muted-foreground">
                {ownMerch.length > 0
                  ? `${ownMerch.length} позиций в каталоге`
                  : "Сейчас опубликованных изданий нет"}
              </p>
            </div>
            <div className="border border-border bg-background p-6 lg:p-8">
              <Users size={20} className="text-baikal mb-4" />
              <h3 className="text-lg font-medium mb-3"><ManagedText field="souvenirs_souvenirs_06" /></h3>
              <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                <ManagedText field="souvenirs_souvenirs_07" />
              </p>
              <p className="text-xs text-muted-foreground">
                {makers.length > 0
                  ? `${makers.length} мастеров в каталоге`
                  : "Принимаем заявки на размещение"}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="catalog" className="border-b border-border">
        <div className="mx-auto max-w-7xl px-6 lg:px-8 py-14 lg:py-16">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div>
              <h2 className="text-2xl font-medium mb-2"><ManagedText field="souvenirs_souvenirs_08" /></h2>
              <p className="text-sm text-muted-foreground max-w-xl">
                <ManagedText field="souvenirs_souvenirs_09" />
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {SOUVENIR_CATEGORY_FILTERS.map((filter) => (
                <span
                  key={filter.value}
                  className="text-xs uppercase tracking-widest border border-border px-3 py-1.5 text-muted-foreground"
                >
                  {filter.label}
                </span>
              ))}
            </div>
          </div>

          {products.length === 0 ? (
            <PrelaunchState surface="souvenirs" compact className="sh-store-empty" />
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {makers.length > 0 && (
        <section className="border-b border-border bg-muted/20">
          <div className="mx-auto max-w-7xl px-6 lg:px-8 py-14 lg:py-16">
            <h2 className="text-2xl font-medium mb-2"><ManagedText field="souvenirs_souvenirs_10" /></h2>
            <p className="text-sm text-muted-foreground mb-8 max-w-xl">
              <ManagedText field="souvenirs_souvenirs_11" />
            </p>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {makers.map((maker) => (
                <MakerCard key={maker.id} maker={maker} />
              ))}
            </div>
          </div>
        </section>
      )}

      {products.length > 0 && (
      <section className="border-b border-border">
        <div className="mx-auto max-w-7xl px-6 lg:px-8 py-14 lg:py-16">
          <h2 className="text-2xl font-medium mb-8"><ManagedText field="souvenirs_souvenirs_12" /></h2>
          <ol className="grid md:grid-cols-3 gap-8">
            {[
              {
                step: "01",
                title: "Выберите товар",
                text: "Откройте карточку - там описание, связь с маршрутами и форма заявки.",
              },
              {
                step: "02",
                title: "Оставьте заявку",
                text: "Укажите контакт и количество. Оплаты на сайте нет - только запрос.",
              },
              {
                step: "03",
                title: "Согласуем детали",
                text: "Мы ответим лично: наличие, сроки, доставка или самовывоз в Иркутске.",
              },
            ].map((item) => (
              <li key={item.step} className="border border-border p-6">
                <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-3">
                  {item.step}
                </p>
                <p className="font-medium mb-2"><ManagedText field={headingByDefault("souvsteps", "heading", item.title)} fallback={item.title} /></p>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  <ManagedText field={headingByDefault("souvsteps", "subtitle", item.text)} fallback={item.text} />
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      )}

      <section className="border-b border-border bg-muted/20">
        <div className="mx-auto max-w-7xl px-6 lg:px-8 py-14 lg:py-16">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border border-border bg-background p-8">
            <div>
              <h2 className="text-xl font-medium mb-2"><ManagedText field="souvenirs_souvenirs_13" /></h2>
              <p className="text-sm text-muted-foreground max-w-lg leading-relaxed">
                <ManagedText field="souvenirs_souvenirs_14" />
              </p>
            </div>
            <Link
              href="/souvenirs/submit-maker"
              className="inline-flex h-11 items-center justify-center bg-foreground text-primary-foreground px-6 text-sm font-medium hover:bg-foreground/90 shrink-0"
            >
              Подать заявку
            </Link>
          </div>
        </div>
      </section>

      <section className="border-b border-border">
        <div className="mx-auto max-w-7xl px-6 lg:px-8 py-14 lg:py-16">
          <h2 className="text-xl font-medium mb-6 flex items-center gap-2">
            <MapPin size={18} className="text-baikal" />
            <ManagedText field="souvenirs_souvenirs_15" />
          </h2>
          <RelatedMaterialLinks>
            <RelatedMaterialLink href="/map">
              Маршруты по Иркутску
            </RelatedMaterialLink>
            <RelatedMaterialLink href="/explore">
              Материалы «Исследовать»
            </RelatedMaterialLink>
            <RelatedMaterialLink
              href="/explore/photos"
            >
              Фотоархив
            </RelatedMaterialLink>
            <RelatedMaterialLink
              href="/ar-postcards"
            >
              AR-открытки
            </RelatedMaterialLink>
          </RelatedMaterialLinks>
        </div>
      </section>

      <ContactCtaSection variant="souvenir" sourceType="souvenirs" sourceBlock="souvenirs-index" />
    </div>
  );
}
