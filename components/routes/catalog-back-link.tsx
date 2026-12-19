"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { isExperienceFilterId } from "@/lib/data/experiences";

function BackLink({ filter = "" }: { filter?: string }) {
  return (
    <Link href={isExperienceFilterId(filter) ? "/map?filter=" + filter : "/map"}
      className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8">
      <ArrowLeft size={14} />
      Маршруты и экскурсии
    </Link>
  );
}

function FilteredBackLink() {
  const params = useSearchParams();
  return <BackLink filter={params.get("filter") ?? ""} />;
}

export function CatalogBackLink() {
  return <Suspense fallback={<BackLink />}><FilteredBackLink /></Suspense>;
}
