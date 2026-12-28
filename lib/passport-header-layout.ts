/** The Passport stack uses a single inherited animated length. Only the
 * static primary border-box height and original hidden/focus state are inputs. */
export const passportStackHeaderHeight=(height:number):number|null=>Number.isFinite(height)&&height>0?height:null;
export const passportStackState=(hidden:string|undefined,focusWithin:boolean):"hidden"|"visible"=>hidden==="true"&&!focusWithin?"hidden":"visible";
/** Public rendering only, restricted to the legacy number belonging to each
 * actual Passport eyebrow. The saved CMS string and other headings stay intact. */
export const withoutPassportEyebrowNumber=(value:string,number:"01"|"02"|"06"):string=>
 value.replace(new RegExp("^"+number+"(?:\\s*\\/\\s*|\\.\\s+|\\s+)(?=[^\\s/.])","u"),"");
export const withoutPassportAboutNumber=(value:string):string=>withoutPassportEyebrowNumber(value,"01");
