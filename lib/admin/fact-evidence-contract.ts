import {FACT_TARGETS_V1,type FactField} from "./fact-evidence-fields-v1";
/** DEV-09: fixed editorial fields over the canonical content tables. No new city or tenant model. */
export const FACT_CITY = "irkutsk" as const;
export const FACT_SOURCE_KINDS = ["official", "service", "editorial", "personal-confirmation"] as const;
export const FACT_STATES = ["unverified", "verified", "outdated", "disputed"] as const;
export type FactSourceKind = typeof FACT_SOURCE_KINDS[number];
export type FactState = typeof FACT_STATES[number];
export const FACT_TARGETS=FACT_TARGETS_V1;
export type FactTargetType=keyof typeof FACT_TARGETS;
export const FACT_TARGET_TYPES=Object.keys(FACT_TARGETS) as FactTargetType[];
export type FactRef={target:FactTargetType;targetId:number;fieldKey:string};
export function factTarget(value:unknown):FactTargetType|null {
  return typeof value==="string"&&Object.hasOwn(FACT_TARGETS,value)?value as FactTargetType:null;
}
export function factField(target:FactTargetType,fieldKey:unknown):FactField|null{
 const fields:Readonly<Record<string,FactField>>=FACT_TARGETS[target].fields;
 return typeof fieldKey==="string"&&Object.hasOwn(fields,fieldKey)?fields[fieldKey]:null;
}
export function factId(value:unknown):number|null{
 const n=typeof value==="string"&&/^[1-9]\d{0,9}$/.test(value)?Number(value):value;
 return typeof n==="number"&&Number.isSafeInteger(n)&&n>0&&n<=2147483647?n:null;
}
export function factRef(target:unknown,id:unknown,fieldKey:unknown):FactRef|null{
 const t=factTarget(target),i=factId(id);
 return t&&i&&typeof fieldKey==="string"&&factField(t,fieldKey)?{target:t,targetId:i,fieldKey}:null;
}
export const factSourceLabels:Record<FactSourceKind,string>={official:"Официальный источник",service:"Сервис / организатор",editorial:"Редакционный источник","personal-confirmation":"Личная проверка ответственным"};
export const factStateLabels:Record<FactState,string>={unverified:"Не подтверждено",verified:"Подтверждено",outdated:"Требуется повторная проверка",disputed:"Оспаривается"};
