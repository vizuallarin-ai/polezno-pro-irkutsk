import { strict as assert } from "node:assert";
import { test } from "node:test";
import { DEFAULT_CRM_FILTERS, crmQueueParams, irkutskContactIso, parseCrmReadQuery } from "../lib/leads/queue-contract";
const parse=(query:string,role:"admin"|"coordinator"="admin")=>parseCrmReadQuery(new URLSearchParams(query),role);
test("queue and detail defaults remain compatible with existing C1 callers",()=>{
 assert.deepEqual(parse(""),{mode:"queue",filters:DEFAULT_CRM_FILTERS});
 assert.deepEqual(parse("leadId=42","coordinator"),{mode:"detail",leadId:42,historyPage:1});
 assert.deepEqual(parse("leadId=42&historyPage=2"),{mode:"detail",leadId:42,historyPage:2});
 assert.deepEqual(parse("leadId=2147483647"),{mode:"detail",leadId:2147483647,historyPage:1});
 assert.deepEqual(parse(crmQueueParams({...DEFAULT_CRM_FILTERS,bucket:"overdue",requestType:"event_interest",period:"7",assignee:"unassigned",page:3})),{mode:"queue",filters:{...DEFAULT_CRM_FILTERS,bucket:"overdue",requestType:"event_interest",period:"7",assignee:"unassigned",page:3}});
});
test("unknown, duplicate, ambiguous, or oversized query inputs fail closed",()=>{
 for(const q of ["page=0","page=-1","page=1.2","page=1e2","page=10001","page=1&page=2","leadId=0","leadId=01","leadId=1%20","leadId=%201","leadId=1%0A","leadId=2147483648","leadId=9007199254740991","leadId=1&leadId=2","leadId=2.2","leadId=2&bucket=all","historyPage=2","bucket=unknown","period=6","source=sql","assignee=0","requestType=garbage","field=anything"])assert.equal(parse(q),null,q);
});
test("coordinator filters cannot select another coordinator or owner-only source",()=>{
 for(const q of ["assignee=44","source=direct","source=unknown"])assert.equal(parse(q,"coordinator"),null,q);
 assert.equal(parse("assignee=mine") ,null);
 assert(parse("assignee=mine&requestType=event_interest","coordinator"));
 assert(parse("assignee=unassigned","coordinator"));
 assert(parse("assignee=44&source=direct","admin"));
});
test("Irkutsk wall time maps to explicit offset independent of browser timezone and invalid calendars fail",()=>{
 for(const tz of ["UTC","America/Los_Angeles","Asia/Irkutsk"]){const previous=process.env.TZ;process.env.TZ=tz;try{assert.equal(irkutskContactIso("2027-01-02T00:15"),"2027-01-01T16:15:00.000Z");assert.equal(irkutskContactIso("2027-01-02T23:59"),"2027-01-02T15:59:00.000Z");}finally{if(previous===undefined)delete process.env.TZ;else process.env.TZ=previous;}}
 for(const value of ["","2027-02-29T10:00","2027-02-31T12:00","2027-12-01T24:00","2027-01-01T09:60","2027-01-01T09:00Z"])assert.equal(irkutskContactIso(value),null,value);
});
