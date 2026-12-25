import {ManagedText} from "@/components/cms/managed-text";
import Link from "next/link";
import {ArrowRight} from "lucide-react";
import type {Route} from "@/lib/data/routes";
import {routeToExperience} from "@/lib/experiences";
import {ExperienceCard} from "@/components/experiences/experience-card";
import {PrelaunchState} from "@/components/prelaunch/prelaunch-state";

export function ExploreRoutesPreview({routes}:{routes:Route[]}){
 return <section className="mb-24" aria-labelledby="explore-routes-heading">
  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
   <div><p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-3">Маршруты</p>
    <h2 id="explore-routes-heading" className="type-section-title"><ManagedText field="explore_exploreroutesp_01"/></h2></div>
   <Link href="/map" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">Все маршруты <ArrowRight size={14}/></Link>
  </div>
  {routes.length===0?<PrelaunchState surface="map" compact/>:
   <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
    {routes.map(route=><ExperienceCard key={route.slug} experience={routeToExperience(route)} headingLevel={3}/>)}
   </div>}
 </section>;
}

