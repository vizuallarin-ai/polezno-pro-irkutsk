/** Keep the secondary navigation below the visible primary edge. */
export const visiblePassportHeaderEdge=(bottom:number):number=>Number.isFinite(bottom)?Math.max(0,bottom):0;
/** Public rendering only, restricted to the legacy number belonging to each
 * actual Passport eyebrow. The saved CMS string and other headings stay intact. */
export const withoutPassportEyebrowNumber=(value:string,number:"01"|"02"|"06"):string=>
 value.replace(new RegExp("^"+number+"(?:\\s*\\/\\s*|\\.\\s+|\\s+)(?=[^\\s/.])","u"),"");
export const withoutPassportAboutNumber=(value:string):string=>withoutPassportEyebrowNumber(value,"01");
