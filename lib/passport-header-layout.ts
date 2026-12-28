/** Keep the secondary navigation below the visible primary edge. */
export const visiblePassportHeaderEdge=(bottom:number):number=>Number.isFinite(bottom)?Math.max(0,bottom):0;
/** Only the legacy ornamental prefix on the managed About heading. */
export const withoutPassportAboutNumber=(value:string):string=>value.replace(/^01(?:\s+|\.\s+)(?=\S)/u,"");
