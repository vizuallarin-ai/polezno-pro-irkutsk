import {formatRussianText} from "@/lib/typography/russian";

/** Shared editorial wordmark; callers own the destination and accessible label. */
export function ProjectWordmarkText({projectName}:{projectName:string}){
 return projectName.toLowerCase().trim()==="полезно про иркутск"?<><span className="e5-brand-eyebrow">Полезно про</span>{" "}<span>Иркутск</span></>:formatRussianText(projectName);
}
