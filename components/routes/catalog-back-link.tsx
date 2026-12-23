"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { isExperienceFilterId } from "@/lib/data/experiences";

function BackLink({ filter = "", q = "", time = "" }: { filter?: string; q?: string; time?: string }) {
  const params = new URLSearchParams();
  if (isExperienceFilterId(filter)) params.set("filter",filter);
  if (q) params.set("q",q);
  if (time === "short" || time === "long") params.set("time",time);
  return (
    <Link href={params.size ? "/map?" + params.toString() : "/map"}
      className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8">
      <ArrowLeft size={14} />
      Маршруты и экскурсии
    </Link>
  );
}

function FilteredBackLink() {
  const params = useSearchParams();
  return <BackLink filter={params.get("filter") ?? ""} q={params.get("q") ?? ""} time={params.get("time") ?? ""} />;
}

export function CatalogBackLink() {
  return <Suspense fallback={<BackLink />}><FilteredBackLink /></Suspense>;
}
