import assert from "node:assert/strict";
import test from "node:test";
import {FACT_TARGETS,FACT_TARGET_TYPES,factField,factRef,factId,FACT_CITY} from "../lib/admin/fact-evidence-contract";
import {parseReviewCommand,normalizeFactSourceUrl,reviewPolicy,effectiveFactState,dueFactKey} from "../lib/admin/fact-review-policy";
const now=new Date("2026-12-24T16:30:00Z");
const base={target:"events",targetId:1,fieldKey:"schedule",baseRevision:0,claimToken:"a".repeat(64),state:"verified",sourceKind:"official",sourceUrl:"https://example.invalid/event",sourceNote:"",checkedDate:"2026-12-25",nextReviewDate:"",comment:""};
test("allowlisted claims only, positive canonical IDs, fixed city; no arbitrary field/collection",()=>{
 assert.equal(FACT_CITY,"irkutsk");
 assert.deepEqual(FACT_TARGET_TYPES,["events","places","partners","routes","excursions","articles"]);
 assert.equal(Object.values(FACT_TARGETS).reduce((n,t)=>n+Object.keys(t.fields).length,0),34);
 assert.ok(factField("events","schedule"));assert.equal(factField("events","__proto__"),null);
 assert.equal(factRef("leads",1,"phone"),null);assert.equal(factRef("events",1,"isPast"),null);
 assert.equal(factId("001"),null);assert.equal(factId("2147483648"),null);assert.equal(factId("2.0"),null);assert.equal(factId("1"),1);
});
test("sources are explicit http(s) links or explanation, never credentials/unsupported schemes",()=>{
 assert.equal(normalizeFactSourceUrl("https://example.invalid/a#x"),"https://example.invalid/a#x");
 assert.equal(normalizeFactSourceUrl("http://example.invalid"),"http://example.invalid/");
 for(const v of ["javascript:alert(1)","data:text/plain,x","//example.invalid","ftp://example.invalid","https://u:p@example.invalid/","http://exa mple.invalid","https://x.invalid/\nabc"])assert.equal(normalizeFactSourceUrl(v),undefined);
 assert.ok(parseReviewCommand(base));for(const extra of ["actorId","cityId","claim","updatedBy"])assert.equal(parseReviewCommand({...base,[extra]:"spoof"}),null);
 assert.equal(parseReviewCommand({...base,sourceUrl:"mailto:a@example.invalid"}),null);
 assert.equal(parseReviewCommand({...base,checkedDate:"2026-02-31"}),null);
});
test("human-checked date required; source required; event policy caps review before event start",()=>{
 const c=parseReviewCommand(base)!;
 assert.equal(reviewPolicy(c,{startDate:"2026-12-26T16:00:00Z",endDate:null},now)?.nextReviewDate,"2026-12-27");
 assert.equal(reviewPolicy({...c,checkedDate:null}, {startDate:"2026-12-26T16:00:00Z"},now),null);
 assert.equal(reviewPolicy({...c,checkedDate:"2026-12-26"}, {startDate:"2026-12-26T16:00:00Z"},now),null);
 assert.equal(reviewPolicy({...c,sourceUrl:null,sourceNote:null}, {startDate:"2026-12-26T16:00:00Z"},now),null);
 assert.equal(reviewPolicy({...c,sourceUrl:null,sourceNote:"Личная проверка указана"},{startDate:"2026-12-26T16:00:00Z"},now)?.nextReviewDate,"2026-12-27");
 assert.equal(reviewPolicy({...c,nextReviewDate:"2027-01-03"},{startDate:"2026-12-26T16:00:00Z"},now),null);
 assert.equal(reviewPolicy(c,{startDate:"invalid",endDate:null},now),null);
 assert.equal(reviewPolicy(c,{startDate:"2026-12-26T16:00:00Z",endDate:"2026-12-25T16:00:00Z"},now),null);
});
test("no fabricated empty value, coordinate pair, dispute and due semantics",()=>{
 const c=parseReviewCommand({...base,target:"places",fieldKey:"coordinates"})!;
 assert.equal(reviewPolicy(c,{latitude:0,longitude:0},now),null);
 assert.equal(reviewPolicy(c,{latitude:52,longitude:null},now),null);
 assert.equal(reviewPolicy(c,{latitude:52,longitude:104},now)?.nextReviewDate,"2027-03-25");
 assert.equal(reviewPolicy({...c,state:"disputed",comment:null},{latitude:52,longitude:104},now),null);
 assert.equal(effectiveFactState("verified","2026-12-25","2026-12-25"),"outdated");
 assert.equal(effectiveFactState("verified","2026-12-26","2026-12-25"),"verified");
 assert.equal(effectiveFactState("disputed",null,"2026-12-25"),"disputed");
 assert.equal(dueFactKey("9",3),"fact-evidence:9:3");
});
