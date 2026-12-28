import {RecommendationMark} from "@/components/visual/recommendation-mark";
import {PhotoCredit} from "@/components/visual/photo-credit";
import {withoutDuplicatePhotoByline} from "@/lib/photo-credit-caption";
import {EditorialCard,EditorialCardAction} from "@/components/visual/editorial-card";
import Link from "next/link";
import type {ExperienceItem} from "@/lib/data/experiences";
import {catalogCardImageUrl} from "@/lib/catalog-card-media";
import {publicMediaCreditUrl} from "@/lib/public-media-credit";
import {formatRussianText} from "@/lib/typography/russian";
import {buildContactHref,excursionContactHref,routeContactHref,CTA} from "@/lib/cta-constants";

function formatDuration(minutes:number):string{
 if(minutes>=240)return "полдня";
 const h=Math.floor(minutes/60),m=minutes%60;
 if(h>0&&m===0)return `${h} ч`;
 if(h>0)return `${h} ч ${m} мин`;
 return `${m} мин`;
}
/** Guided (B2C) → /contact; corporate (B2B) → /business. Preserve native intents. */
function programHref(item:ExperienceItem,format?:string):string{
 if(format==="corporate"){
  const params=new URLSearchParams();
  if(item.routeSlug)params.set("route",item.routeSlug);
  if(item.excursionSlug)params.set("excursion",item.excursionSlug);
  params.set("format","corporate");params.set("taskType","route_program");params.set("sourceBlock","experience-card");
  return "/business?"+params.toString()+"#business-form";
 }
 if(item.excursionSlug)return excursionContactHref(item.excursionSlug,"experience-card");
 if(item.routeSlug)return routeContactHref(item.routeSlug,"experience-card");
 return buildContactHref({intent:"walk",sourceBlock:"experience-card"});
}
function formatLine(item:ExperienceItem){
 const parts:string[]=[];
 if(item.kind==="route"){
  if(item.isSelfGuided)parts.push("Самостоятельно");
  if(item.isGuidedAvailable)parts.push("С Алёной");
 }else parts.push("С Алёной");
 if(item.isCorporateAvailable)parts.push("Для компании");
 return parts.join(" · ");
}
interface ExperienceCardProps{experience:ExperienceItem;className?:string;headingLevel?:2|3;travelerMode?:boolean;}
const APPROVED_ROUTE_VISUALS:Record<string,{src:string;alt:string;credit:string}>={
 "irkutsk-first-morning":{src:"/media/irkutsk-ornate-building-ilya-kiselev-800x600.webp",alt:"Декоративные детали фасада в Иркутске",credit:"Фото: Илья Киселёв"},
 "wooden-irkutsk":{src:"/media/irkutsk-alena-wooden-street-anna-samoilova-800x600.webp",alt:"Алёна Ямщикова у деревянного фасада в Иркутске",credit:"Фото: Анна Самойлова"},
 "not-for-postcards":{src:"/media/irkutsk-classical-facade-ilya-kiselev-800x600.webp",alt:"Светлый фасад с колоннами в Иркутске",credit:"Фото: Илья Киселёв"}
};
const ROUTE_VISUAL_LABELS:Record<string,string>={
 "irkutsk-first-morning":"Иркутск · утро","wooden-irkutsk":"Деревянное зодчество","not-for-postcards":"Городские детали","gastro-center":"Городские вкусы","irkutsk-to-baikal":"Иркутск → Байкал"
};
export function ExperienceCard({experience,className,headingLevel=2,travelerMode=false}:ExperienceCardProps){
 const primaryLabel=experience.kind==="route"?"Открыть маршрут":"Подробнее";
 const guidedLabel=experience.bookingCta?.trim()||CTA.guided.label;
 const showGuided=!travelerMode&&(experience.isGuidedAvailable||experience.kind==="excursion");
 const placeholder=experience.cover?.includes("map-preview.svg")??false;
 const approvedVisual=experience.kind==="route"&&(!experience.cover||placeholder)?APPROVED_ROUTE_VISUALS[experience.slug]:undefined;
 const cover=catalogCardImageUrl((!placeholder&&experience.cover)||approvedVisual?.src);
 const actualMedia=!approvedVisual&&cover&&experience.coverMedia?.url===cover?experience.coverMedia:undefined;
 const credit=approvedVisual?undefined:experience.coverCredit;
 const creditAuthor=approvedVisual?.credit||credit?.author;
 const facts:string[]=[];
 if(experience.durationLabel)facts.push(formatRussianText(experience.durationLabel));
 else if(experience.duration!=null)facts.push(formatRussianText(formatDuration(experience.duration)));
 if(experience.kind==="excursion"){
  const format=experience.badges.find(badge=>badge.variant==="outline")?.label;
  if(format)facts.push(formatRussianText(format));
  if(experience.groupSize)facts.push(formatRussianText(experience.groupSize));
 }
 if(experience.kind==="route"&&experience.distance!=null&&experience.distance>0)facts.push(`${experience.distance} км`);
 if(experience.kind==="route"&&experience.pointsCount!=null)facts.push(`${experience.pointsCount} точек`);
 const details=[facts.join(" · "),formatLine(experience)].filter(Boolean).join(" · ");
 return <EditorialCard kind={experience.kind} label={experience.kind==="route"?"Маршрут":"Экскурсия"} className={className} headingLevel={headingLevel} routeSlug={experience.kind==="route"?experience.slug:undefined}
  title={<Link href={experience.href}>{formatRussianText(experience.title).replace(/ +-(?= )/g,"\u00a0-")}</Link>}
  media={cover?{...actualMedia,...(actualMedia?{caption:withoutDuplicatePhotoByline(actualMedia.caption,creditAuthor)}:{}),url:cover,alt:approvedVisual?.alt??actualMedia?.alt??experience.coverAlt??"",...(approvedVisual?{width:800,height:600}:{})}:undefined}
  meta={<>{experience.recommended===true&&<RecommendationMark/>}{!cover&&ROUTE_VISUAL_LABELS[experience.slug]&&<span>{ROUTE_VISUAL_LABELS[experience.slug]}</span>}</>}
  credit={cover&&(approvedVisual||credit)?<PhotoCredit className="min-h-[44px] max-w-full" author={creditAuthor}
   photoTitle={credit?.sourceTitle||credit?.title} sourceUrl={publicMediaCreditUrl(credit?.source)}
   license={credit?.license} licenseUrl={publicMediaCreditUrl(credit?.licenseUrl)} modification={credit?.modification}/>:undefined}
  summary={experience.description?formatRussianText(experience.description):undefined}
  facts={details||experience.priceLabel||experience.additionalFee?<div className="grid gap-1">
   {details&&<p className="text-muted-foreground">{details}</p>}
   {experience.priceLabel&&<strong>{formatRussianText(experience.priceLabel)}</strong>}
   {experience.additionalFee&&<p>{experience.additionalFee.after!=null?<>Сверх группы из {experience.additionalFee.after} чел.</>:<>Сверх лимита группы</>}: <strong>{experience.additionalFee.amount.toLocaleString("ru-RU")} ₽/чел.</strong></p>}
  </div>:undefined}
  actions={<>
   <EditorialCardAction href={experience.href} ariaLabel={primaryLabel+": "+experience.title}>{primaryLabel}</EditorialCardAction>
   {showGuided&&<EditorialCardAction href={programHref(experience,"guided")} ariaLabel={guidedLabel+": "+experience.title}>{guidedLabel}</EditorialCardAction>}
  </>}
 />;
}
