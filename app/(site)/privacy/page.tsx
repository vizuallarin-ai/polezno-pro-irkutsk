import { ManagedText } from "@/components/cms/managed-text";
import { sectionMetadata } from "@/lib/seo-metadata";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = sectionMetadata("/privacy", {
  title: "Политика обработки персональных данных",
  description:
    "Политика обработки персональных данных проекта «Полезно про Иркутск».",
  alternates: { canonical: "/privacy" },
  robots: { index: true, follow: true },
});

export default function PrivacyPage() {
  return (
    <div className="pt-24 min-h-screen sh-template" data-sh-template="policy">
      <div className="mx-auto max-w-3xl px-6 lg:px-8 py-16">
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-4">
          Документ
        </p>
        <h1 className="type-page-title mb-8">
          <ManagedText field="privacy_privacy_01" />
        </h1>

        <div className="prose-editorial text-muted-foreground">
          <p>
            Настоящая политика описывает, как проект «Полезно про Иркутск»
            обрабатывает персональные данные, которые вы добровольно
            предоставляете через формы обратной связи, заявки и другие способы
            связи с сайтом.
          </p>

          <h2 className="text-lg text-foreground font-medium">
            <ManagedText field="privacy_privacy_02" />
          </h2>
          <p>
            <ManagedText field="privacy_privacy_03" />
          </p>

          <h2 className="text-lg text-foreground font-medium">
            <ManagedText field="privacy_privacy_04" />
          </h2>
          <p>
            <ManagedText field="privacy_privacy_05" />
          </p>

          <h2 className="text-lg text-foreground font-medium">
            <ManagedText field="privacy_privacy_06" />
          </h2>
          <p>
            <ManagedText field="privacy_privacy_07" />
          </p>

          <h2 className="text-lg text-foreground font-medium"><ManagedText field="privacy_privacy_08" /></h2>
          <p>
            <ManagedText field="privacy_privacy_09" /> <a href="#analytics-preferences" className="underline underline-offset-2">настройках аналитики внизу страницы</a>.
          </p>

          <h2 className="text-lg text-foreground font-medium">
            <ManagedText field="privacy_privacy_10" />
          </h2>
          <p>
            <ManagedText field="privacy_privacy_11" />{" "}
            <Link href="/contact" className="underline underline-offset-2">
              контактов
            </Link>
            .
          </p>

          <p className="text-xs text-muted-foreground/70 pt-8 border-t border-border">
            Документ носит информационный характер. При необходимости юридически
            выверенной редакции обратитесь к специалисту по персональным данным.
            Актуальная версия согласия в формах: 2026-06.
          </p>
        </div>
      </div>
    </div>
  );
}
