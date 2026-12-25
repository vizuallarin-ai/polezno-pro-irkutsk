import { EXPLORE_CATEGORIES } from "@/lib/explore-constants";
import type { PublicHeadingDefinition } from "@/lib/public-headings-registry";

/** Code-owned route templates. A template is not a clickable URL until its
 * allowlisted category or authorized document selection has been resolved. */
export const PAGE_SURFACES = {
  home: {path:"/"}, updates:{path:"/updates"}, about:{path:"/about"}, guides:{path:"/about/guides"},
  passport:{path:"/passport"}, passportAdult:{path:"/passport?version=adult"}, passportChild:{path:"/passport?version=child"},
  explore:{path:"/explore"}, category:{path:"/explore/:category"}, article:{path:"/explore/:slug",collection:"articles"},
  map:{path:"/map"}, route:{path:"/map/:slug",collection:"routes"}, excursion:{path:"/excursions/:slug",collection:"excursions"},
  events:{path:"/events"}, event:{path:"/events/:slug",collection:"events"}, place:{path:"/places/:slug",collection:"places"},
  photos:{path:"/explore/photos"}, photo:{path:"/explore/photos/:slug",collection:"photos"}, photoSubmit:{path:"/explore/photos/submit"},
  souvenirs:{path:"/souvenirs"}, product:{path:"/souvenirs/:slug",collection:"products"}, maker:{path:"/souvenirs/makers/:slug",collection:"makers"},
  makerSubmit:{path:"/souvenirs/submit-maker"}, souvenirSuccess:{path:"/souvenirs/success"}, postcards:{path:"/ar-postcards"}, postcard:{path:"/ar-postcards/:slug",collection:"ar-postcards"},
  business:{path:"/business"}, guest:{path:"/discover/guest"}, local:{path:"/discover/local"},
  contact:{path:"/contact"}, contactEvent:{path:"/contact?intent=event"}, contactBaikal:{path:"/contact?intent=baikal"},
  contactPassport:{path:"/contact?intent=passport"}, contactExcursion:{path:"/contact?intent=excursion"}, contactRoute:{path:"/contact?intent=route"},
  contactWalk:{path:"/contact?intent=walk"},
  contactWalkBirthday:{path:"/contact?intent=walk&sourceBlock=home-birthday"}, contactWalkHome:{path:"/contact?intent=walk&sourceBlock=home-hero"},
  contactWalkFinal:{path:"/contact?intent=walk&sourceBlock=home-final"}, contactWalkGuest:{path:"/contact?intent=walk&sourceBlock=guest-program"}, contactSouvenir:{path:"/contact?intent=souvenir"}, contactAr:{path:"/contact?intent=ar"},
  contactPhoto:{path:"/contact?intent=photo"}, contactExplore:{path:"/contact?intent=explore"}, privacy:{path:"/privacy"},
} as const;
export type SurfaceId=keyof typeof PAGE_SURFACES;
export type LocationState="active"|"conditional"|"fallback";
export type PageLocation={surface:SurfaceId;section:string;state:LocationState;category?:string;anchor?:string};
export const loc=(surface:SurfaceId,section:string,state:LocationState="active",anchor?:string):PageLocation=>({surface,section,state,...(anchor?{anchor}:{})});
export const locations=(ids:readonly SurfaceId[],section:string,state:LocationState="active")=>ids.map(id=>loc(id,section,state));
const ctaSurfaces=["about","map","route","business","souvenirs","product","photos","photo","postcards","postcard","article","explore","maker"] as const;
/** Source paths are internal audit evidence, not arbitrary public routes. */
const bySource:Record<string,readonly PageLocation[]>={
  "app/(site)/about/guides/page.tsx":[loc("guides","guides","conditional")],
  "app/(site)/about/page.tsx":[loc("about","project")],
  "app/(site)/ar-postcards/[slug]/page.tsx":[loc("postcard","question")],
  "app/(site)/ar-postcards/page.tsx":[loc("postcards","catalog")],
  "app/(site)/contact/page.tsx":[loc("contact","contact-options")],
  "app/(site)/discover/[audience]/page.tsx":locations(["local","guest"],"discovery","conditional"),
  "app/(site)/events/[slug]/page.tsx":[loc("event","related","conditional")],
  "app/(site)/events/page.tsx":[loc("events","catalog")],
  "app/(site)/excursions/[slug]/page.tsx":[loc("excursion","details","conditional")],
  "app/(site)/explore/[slug]/page.tsx":[loc("article","continue","conditional")],
  "app/(site)/explore/page.tsx":[loc("explore","overview")],
  "app/(site)/explore/photos/submit/page.tsx":[loc("photoSubmit","header")],
  "app/(site)/passport/page.tsx":[loc("passport","empty-state","fallback")],
  "app/(site)/places/[slug]/page.tsx":[loc("place","continue")],
  "app/(site)/privacy/page.tsx":[loc("privacy","policy")],
  "app/(site)/souvenirs/makers/[slug]/page.tsx":[loc("maker","profile")],
  "app/(site)/souvenirs/page.tsx":[loc("souvenirs","catalog")],
  "app/(site)/souvenirs/submit-maker/page.tsx":[loc("makerSubmit","header")],
  "app/(site)/souvenirs/success/page.tsx":[loc("souvenirSuccess","confirmation")],
  "components/business/business-page-content.tsx":[loc("business","business")],
  "components/cms/content-continue.tsx":[loc("article","continue","conditional")],
  "components/cms/lexical-content.tsx":[loc("article","contents","conditional")],
  "components/cms/related-blocks.tsx":locations(["article","excursion","postcard","product"],"related","conditional"),
  "components/contact/contact-cta-section.tsx":locations(ctaSurfaces,"contact-cta","conditional"),
  "components/explore/explore-routes-preview.tsx":[loc("explore","routes")],
  "components/explore/explore-sections.tsx":[loc("explore","photos-and-contact")],
  "components/home/soft-heritage-home.tsx":[loc("home","home")],
  "components/layout/footer.tsx":[loc("home","shared-footer")], // representative of shared shell
  "components/map/route-sidebar.tsx":[], // not imported by the active public tree
  "components/passport/passport-experience.tsx":locations(["passportAdult","passportChild"],"passport"),
  "components/passport/passport-media.tsx":[loc("passport","press","conditional","passport-media-heading")],
  "components/photos/photo-detail-client.tsx":[loc("photo","details","conditional")],
  "components/photos/photos-page-client.tsx":[loc("photos","archive")],
  "components/routes/route-cta-block.tsx":[loc("map","contact-cta")],
  "components/routes/route-detail-client.tsx":[loc("route","details")],
  "components/routes/routes-page-client.tsx":[loc("map","catalog")],
  "components/sections/place-links.tsx":locations(["article","excursion","photo","route"],"places","conditional"),
  "components/sections/places-preview.tsx":[loc("home","places","conditional","home-places")],
  "components/sections/souvenirs-preview.tsx":[loc("home","souvenirs")],
  "components/visual/author-visual-block.tsx":[loc("home","author","active","author-heading")],
};
const chrome:Readonly<Record<number,SurfaceId>>={
  1:"contactEvent",2:"contactBaikal",3:"contactExcursion",4:"contactRoute",5:"contactWalk",6:"contactSouvenir",7:"contactAr",8:"contactPhoto",9:"contactExplore",10:"contact",
  11:"contactEvent",12:"contactBaikal",13:"contactExcursion",14:"contactRoute",15:"contactWalk",16:"contactSouvenir",17:"contactAr",18:"contactPhoto",19:"contactExplore",20:"contact",
  21:"contactEvent",22:"contactBaikal",23:"contactPassport",25:"contactSouvenir",26:"contactAr",27:"contactPhoto",28:"contactExplore",29:"contact",
};
const cta:Readonly<Record<number,readonly SurfaceId[]>>={
  1:["about"],2:["map"],3:["route"],4:["business"],5:["souvenirs","product"],6:["photos"],7:["photo"],8:["postcards","postcard"],9:["article"],10:["explore"],11:["maker"],
  14:["map"],15:["route"],16:["business"],17:["souvenirs","product"],18:["photos"],19:["photo"],20:["postcards","postcard"],21:["article"],22:["explore"],23:["maker"],24:["about"],
};
const prelaunch:Readonly<Record<number,readonly SurfaceId[]>>={1:["map","explore"],3:["souvenirs","home"],4:["postcards"],5:["photos"],6:["guides"]};
const suffix=(key:string)=>Number(key.split("_").at(-1));

/** Stored owner copy is retained for history/rollback, but these approved removed
 * duplicate route/Explore/ordinal and former press intro slots no longer render.
 */
export const RETIRED_PASSPORT_HEADING_KEYS = [
 "passport_passportexperi_19","passport_passportexperi_20","passport_passportexperi_21",
 "passport_passportexperi_23","passport_passportexperi_24","passport_passportexperi_25",
 "passport_press_heading","passport_passportmedia_01",
] as const;
export function retiredPassportHeadingReason(key:string):string|undefined {
 if(!(RETIRED_PASSPORT_HEADING_KEYS as readonly string[]).includes(key))return;
 return "Retained schema/history only: approved passport route/Explore duplication, decorative ordinals or former press intro was removed; no active public render location.";
}
export function headingLocations(d:PublicHeadingDefinition):readonly PageLocation[]{
  const k=d.key,n=suffix(k);
  if(retiredPassportHeadingReason(k))return [];
  if(d.scope==="homeScenario"||k==="home_scenario_heading")return [loc("home","scenarios","active","scenarios")];
  if(d.scope==="exploreCategory"){
    const category=EXPLORE_CATEGORIES.find(c=>k===`explore_cat_${c.slug.replace(/-/g,"_")}_${d.role==="heading"?"title":"subtitle"}`);
    if(!category)throw new Error(`Unknown category slot ${k}`);
    return [loc("explore","categories","active","places"),{...loc("category","header"),category:category.slug}];
  }
  if(d.scope==="chrome"&&n===24)return locations(["contactWalkBirthday","contactWalkHome","contactWalkFinal","contactWalkGuest"],"contact-hero");
  if(d.scope==="chrome")return chrome[n]?[loc(chrome[n],"contact-hero")]:[];
  if(d.scope==="cta")return locations(cta[n]||[],"contact-cta");
  if(d.scope==="prelaunch")return locations(prelaunch[n>8?n-8:n]||[],"empty-state","conditional");
  if(d.scope==="arsteps")return [loc("postcards","how-it-works")];
  if(d.scope==="souvsteps")return [loc("souvenirs","order-steps")];
  if(d.scope==="businesscopy"){
    if(n===13||n===26)return []; // SEO-only constants, never offered as visual text
    const section=n>=27?"faq":n<=4||(n>=14&&n<=17)?"workflow":n<=8||(n>=18&&n<=21)?"why":"formats";
    return [loc("business",section)];
  }
  if(k.startsWith("home_hero_"))return [loc("home","hero","active","hero-title")];
  if(k==="home_freshness_heading")return [loc("home","freshness","conditional","home-freshness-heading"),loc("updates","feed","conditional","updates-title")];
  if(k.startsWith("home_editorial_"))return [loc("home","stories","conditional","home-stories")];
  if(["home_photo_heading","home_photos_eyebrow","home_softheritageho_01"].includes(k))return [loc("home","photos","active","photos-title")];
  if(k.startsWith("home_passport_"))return [loc("home","passport")];
  if(k.startsWith("home_final_"))return [loc("home","final-cta","active","final-title")];
  if(k.startsWith("passport_passportexperi_")){
    const section=n===1?"hero":n<=4?"about":n<=10?"versions":n<=18?"partners":n<=22?"route":n<=25?"explore":"buy";
    const versions:SurfaceId[]=n===8?["passportAdult"]:n===9?["passportChild"]:["passportAdult","passportChild"];
    return versions.map(v=>loc(v,section,(n>=13&&n<=18)||n===22?"conditional":"active",section==="hero"?undefined:section));
  }
  if(k==="passport_fallback_title")return [loc("passport","empty-state","fallback")];
  if(k.startsWith("discover_local_"))return [loc("local",k.endsWith("_title")||k.endsWith("_intro")?"header":k.endsWith("_ideas")?"ideas":"tours",k.endsWith("_title")||k.endsWith("_intro")?"fallback":"conditional")];
  if(k.startsWith("discover_guest_"))return k.endsWith("_tours")?locations(["guest","local"],"tours","conditional"):[loc("guest",k.endsWith("_ideas")?"ideas":"header",k.endsWith("_ideas")?"active":"fallback")];
  if(k==="discover_audience_01"||k==="discover_audience_04")return [loc("local",n===1?"header":"places",n===4?"conditional":"active")];
  if(k==="discover_audience_02"||k==="discover_audience_05")return [loc("guest",n===2?"header":"places",n===5?"conditional":"active")];
  if(k==="discover_audience_03")return locations(["guest","local"],"curated","conditional");
  if(k.startsWith("explore_page_")||k==="explore_explore_01")return [loc("explore","header")];
  if(k==="explore_explore_02")return [loc("explore","featured","conditional","explore-featured-heading")];
  if(k.startsWith("explore_exploresection_"))return [loc("explore",n<=3?"photos":"contact-cta",n===3?"conditional":"active",n<=3?"explore-photos-heading":"explore-cta-heading")];
  if(k==="explore_relatedblocks_02")return [loc("article","related-excursion","conditional")];
  if(k.startsWith("postcards_hero_"))return [loc("postcards","header")];
  if(k.startsWith("about_wooden_"))return [loc("about","architecture")];
  if(k.startsWith("about_layers_"))return [loc("about","layers")];
  if(k==="explore_slug_01")return EXPLORE_CATEGORIES.map(c=>({...loc("category","header"),category:c.slug}));
  if(k.startsWith("about_about_"))return [loc("about",["manifesto","values","author","related"][n-1],n===4?"conditional":"active")];
  if(k.startsWith("postcards_arpostcards_"))return [loc("postcards",n<=2?"how-it-works":n<=4?"catalog":n===5?"destinations":n<=7?"contact":n===8?"faq":"final-cta",n===3||n===4?"conditional":"active",n===3||n===4?"catalog":undefined)];
  if(k.startsWith("souvenirs_souvenirs_"))return [loc("souvenirs",n<=2?"header":n<=7?"directions":n<=9?"catalog":n<=11?"makers":n===12?"order-steps":n<=14?"maker-invitation":"related",n>=8&&n<=11?"conditional":"active",n>=8&&n<=9?"catalog":undefined)];
  if(k==="events_title")return [loc("events","header")];
  if(k.startsWith("events_events_"))return [loc("events",n<=2?"empty-state":n===3?"contact":"catalog",n<=2?"conditional":"active")];
  if(k.startsWith("privacy_privacy_"))return [loc("privacy",n===1?"header":n<=3?"data":n<=5?"purpose":n<=7?"retention":n<=9?"analytics":"rights")];
  if(k.startsWith("business_businesspageco_"))return [loc("business",["hero","hero","directions","audiences","tasks","workflow","why","formats","corporate-routes","form","form","faq","related","final-cta","final-cta"][n-1],n===9||n===13?"conditional":"active")];
  if(k==="business_hero_title")return [loc("business","hero")];
  if(k.startsWith("photos_photodetailcli_"))return [loc("photo",["attribution","description","related","similar"][n-1],"conditional")];
  if(k==="photos_title")return [loc("photos","header")];
  if(k.startsWith("photos_photospageclie_"))return [loc("photos",n===1?"header":"contact-cta")];
  if(k.startsWith("walks_routedetailcli_"))return [loc("route",["stops","formats","related"][n-1],"conditional")];
  if(k.startsWith("walks_routespageclie_"))return [loc("map",n<=4?"header":"guided-catalog","conditional")];
  if(k==="walks_catalog_title")return [loc("map","header")];
  if(d.source&&Object.hasOwn(bySource,d.source))return bySource[d.source];
  throw new Error(`Missing location for heading ${k}`);
}
