/** Native public.leads.id is PostgreSQL int4, not an arbitrary JS safe integer. */
export const CRM_NATIVE_LEAD_ID_MAX=2147483647;
export function isNativeLeadId(value:unknown):value is number {
 return typeof value==="number"&&Number.isInteger(value)&&value>0&&value<=CRM_NATIVE_LEAD_ID_MAX;
}
export function parseNativeLeadId(value:unknown):number|undefined {
 if(typeof value!=="string"||!/^[1-9][0-9]{0,9}$/.test(value))return undefined;
 const id=Number(value);
 return isNativeLeadId(id)&&String(id)===value?id:undefined;
}
