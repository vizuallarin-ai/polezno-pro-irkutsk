/** One native business intake path. Existing queries stay unchanged when sourceTitle is absent. */
export function buildBusinessFormHref(taskType:string,sourceBlock:string,sourceTitle?:string) {
 const params=new URLSearchParams({taskType,sourceBlock});
 if(sourceTitle)params.set("sourceTitle",sourceTitle);
 return `/business?${params.toString()}#business-form`;
}
export const passportPartnerFormHref=(placement:"top"|"existing"="existing")=>buildBusinessFormHref("partner_program",placement==="top"?"passport-partnership-top":"passport-partnership","Паспорт путешественника");