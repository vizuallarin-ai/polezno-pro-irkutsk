import { sectionMetadata } from "@/lib/seo-metadata";
import { publicPlaces } from "@/lib/discovery";
import { getSiteSettings } from "@/lib/site-settings";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PassportExperience } from "@/components/passport/passport-experience";
import { getPublishedPassportData } from "@/lib/passport-public-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPublishedPassportData();
  if (!data) {
    return sectionMetadata("/passport", {
      title: "Паспорт путешественника - в разработке",
      description: "Физический паспорт и городской путеводитель по Иркутску готовятся к запуску.",
      alternates: { canonical: "/passport" },
      robots: { index: false, follow: false },
    });
  }
  return sectionMetadata("/passport", {
    title: "Паспорт путешественника - Иркутск",
    description: data.project.summary,
    alternates: { canonical: "/passport" },
    robots: { index: true, follow: true },
  });
}

export default async function PassportPage({ searchParams }: { searchParams: Promise<{ version?: string }> }) {
  const data = await getPublishedPassportData();
  if (data) {
    const version = (await searchParams).version === "child" ? "child" : "adult";
    const places = await publicPlaces();
    for (const edition of [data.adult, data.child]) {
      edition.places = edition.places.map(place => ({
        ...place,
        publicHref: places.some(p => String(p.id) === place.id) ? "/places/" + place.slug : undefined,
      }));
    }
    return <PassportExperience key={version} telegram={(await getSiteSettings()).contact.telegram} data={data} initialVersion={version} preview={false} />;
  }

  return (
    <div className="pt-24 sh-template" data-sh-template="passport">
      <section className="mx-auto grid min-h-[calc(100svh-6rem)] max-w-7xl items-center gap-12 px-6 py-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-20 lg:px-8 lg:py-24">
        <div className="max-w-2xl">
          <p className="type-eyebrow mb-6 text-muted-foreground">Новый проект «Полезно про Иркутск»</p>
          <h1 className="type-page-title max-w-xl text-foreground" style={{ fontSize: "clamp(1.75rem, 6vw, 4rem)", lineHeight: 1.04 }}>
            <span className="block">Паспорт</span>
            <span className="block whitespace-nowrap">путешественника</span>
          </h1>
          <p className="type-lead mt-8 max-w-xl text-muted-foreground">
            Физический паспорт соединит прогулки по Иркутску с цифровым городским путеводителем. Сейчас готовятся материалы, а правила и условия приобретения уточняются.
          </p>
          <p className="mt-8 inline-flex min-h-10 items-center border-y border-border py-2 type-ui-label text-foreground">Готовится к запуску</p>
          <div className="mt-10">
            <Link href="/explore" className="group inline-flex min-h-12 items-center gap-3 border-b border-foreground pb-2 type-button text-foreground transition-colors hover:text-baikal">
              Пока - читать истории Иркутска
              <ArrowUpRight size={16} aria-hidden="true" className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        <div aria-hidden="true" className="relative flex min-h-72 items-center justify-center overflow-hidden border-y border-border bg-muted/20 px-8 py-16 sm:min-h-96 lg:min-h-[34rem]">
          <svg viewBox="0 0 560 420" fill="none" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid meet">
            <path d="M71 328C132 312 105 238 177 224C245 210 239 137 310 153C382 169 364 92 488 74" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 9" className="text-baikal/50" />
            <circle cx="71" cy="328" r="5" fill="currentColor" className="text-baikal" />
            <circle cx="177" cy="224" r="4" fill="currentColor" className="text-foreground/50" />
            <circle cx="310" cy="153" r="4" fill="currentColor" className="text-foreground/50" />
            <circle cx="488" cy="74" r="5" fill="currentColor" className="text-baikal" />
          </svg>
          <p className="type-editorial relative max-w-xs text-center text-3xl leading-snug text-foreground sm:text-4xl">Город открывается тем, кто идёт дальше</p>
          <span className="absolute bottom-5 left-6 type-caption text-muted-foreground">Иркутск · Байкал</span>
          <span className="absolute right-6 top-5 type-caption text-muted-foreground">Скоро</span>
        </div>
      </section>
    </div>
  );
}
