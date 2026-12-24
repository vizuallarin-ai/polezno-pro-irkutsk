import {createHash,createHmac,timingSafeEqual} from "node:crypto";
export type RevisionTuple={id:number;lead_version:string;assignment_version:string|null;activity_version:string|null};
import {CRM_REVISION_PATTERN} from "./command-contract";
/** Opaque actor-scoped native row versions plus assignment and activity receipt version. No PII. */
export function crmRevision(actor:{id:number;role:"admin"|"coordinator"},row:RevisionTuple,secret=process.env.PAYLOAD_SECRET):string{
 if(!secret?.trim())throw new Error("CRM revision unavailable");
 return createHmac("sha256",secret).update(JSON.stringify([1,actor.id,actor.role,row.id,row.lead_version,row.assignment_version,row.activity_version])).digest("hex");
}
export function equalDigest(a:string,b:string):boolean{
 return CRM_REVISION_PATTERN.test(a)&&CRM_REVISION_PATTERN.test(b)&&timingSafeEqual(Buffer.from(a,"hex"),Buffer.from(b,"hex"));
}
export function receiptKeyHash(token:string):string{return createHash("sha256").update(token.toLowerCase()).digest("hex");}
export function commandFingerprint(command:object):string{return createHash("sha256").update(JSON.stringify(command)).digest("hex");}
