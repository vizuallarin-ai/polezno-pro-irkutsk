import { ManagedText } from "@/components/cms/managed-text";
import { sectionMetadata } from "@/lib/seo-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { Check, ArrowRight } from "lucide-react";

export const metadata: Metadata = sectionMetadata("/souvenirs/success", {
  title: "Заказ оформлен - спасибо!",
  robots: { index: false },
});

export default function SouvenirsSuccessPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center sh-template" data-sh-template="submission">
      <div className="sh-status-tile w-16 h-16 rounded-full bg-success-soft flex items-center justify-center mb-8">
        <Check size={26} className="text-success-accent" />
      </div>

      <p className="text-xs uppercase tracking-[0.4em] text-muted-foreground mb-3">
        Заказ оформлен
      </p>
      <h1 className="type-page-title text-foreground mb-4">
        <ManagedText field="souvenirs_success_01" />
      </h1>
      <p className="text-muted-foreground max-w-sm leading-relaxed mb-10">
        <ManagedText field="souvenirs_success_02" />
      </p>

      <div className="flex flex-col sm:flex-row gap-4">
        <Link
          href="/souvenirs"
          className="inline-flex h-11 items-center gap-2 bg-foreground text-primary-foreground px-7 text-sm font-medium hover:bg-foreground/90 transition-colors duration-200 group"
        >
          Вернуться в каталог
          <ArrowRight
            size={14}
            className="transition-transform duration-200 group-hover:translate-x-1"
          />
        </Link>
        <Link
          href="/map"
          className="inline-flex h-11 items-center px-7 text-sm border border-border hover:bg-muted transition-colors duration-200"
        >
          Смотреть маршруты
        </Link>
      </div>
    </div>
  );
}
