import { getAdminPageFields, resolvePageFieldTarget, type RegistryPrincipal } from "./page-field-registry";
import { directHeadingEligible } from "./heading-edit-contract";
import { PAGE_SURFACES } from "./page-field-locations";
import { EXPLORE_CATEGORIES } from "@/lib/explore-constants";

export type PreviewLocation={page:string; section:string; state:string; anchor?:string};
export type PreviewField={id:string; label:string; fieldPath:string; storage:string; editHref:string; isHeading:boolean; needsRecord:boolean; directEdit:boolean; state:string; locations:PreviewLocation[]};
export type PreviewPage={href:string; label:string};
export type PagePreviewModel={pages:PreviewPage[];fields:PreviewField[]};

const labels:Record<string,string>={"/":"Главная","/about":"О проекте","/about/guides":"Гиды","/passport":"Паспорт путешественника","/explore":"Город","/map":"Маршруты","/events":"Мероприятия","/explore/photos":"Фотографии","/souvenirs":"Сувениры","/ar-postcards":"AR-открытки","/business":"Для бизнеса","/contact":"Контакты","/privacy":"Политика данных"};

const recordFieldLabels:Record<string,string>={title:"Заголовок",subtitle:"Подзаголовок",excerpt:"Краткое описание",description:"Описание",coverImage:"Обложка",cover:"Обложка",image:"Изображение",editorialCrop:"Кадрирование изображения",alt:"Альтернативный текст",caption:"Подпись изображения",name:"Имя"};

/** Explicit allowlist from the existing registry; never accept an arbitrary URL or a guessed record slug. */
export function buildPagePreviewModel(principal:RegistryPrincipal|null|undefined):PagePreviewModel|null{
  const registry=getAdminPageFields(principal);
  if(!registry)return null;
  const pages=new Map<string,PreviewPage>();
  const fields:PreviewField[]=registry.flatMap(field=>{
    const editHref=resolvePageFieldTarget(principal,field.id)?.editHref;
    if(!editHref)return [];
    const locations:PreviewLocation[]=field.state==="registered"?field.locations.flatMap(location=>{
      const surface=PAGE_SURFACES[location.surface];
      let href:string=surface.path;
      if("collection" in surface)return [];
      if(href.includes(":category")){
        if(!EXPLORE_CATEGORIES.some(c=>c.slug===location.category))return [];
        href=href.replace(":category",location.category!);
      }
      if(!href.startsWith("/")||href.startsWith("//")||href.includes(":"))return [];
      pages.set(href,{href,label:labels[href]||href});
      return [{page:href,section:location.section,state:location.state,anchor:location.anchor}];
    }):[];
    return [{id:field.id,label:field.owner.kind==="collection"?(recordFieldLabels[field.fieldPath]||field.sectionLabel):field.sectionLabel,fieldPath:field.fieldPath,storage:field.owner.slug,editHref,
      isHeading:field.owner.kind==="global"&&field.owner.slug==="public-headings",
      needsRecord:field.owner.kind==="collection",directEdit:directHeadingEligible(field),state:field.state,locations}];
  });
  return {pages:[...pages.values()].sort((a,b)=>a.href==="/"?-1:b.href==="/"?1:a.href.localeCompare(b.href)),fields};
}
