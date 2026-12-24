import test from "node:test";
import assert from "node:assert/strict";
import {matchesTriggerMarker} from "../lib/migration-schema-markers.mjs";
test("migration trigger gate requires exact enabled row timing and event set",()=>{
 const owner={table_name:"leads",trigger_name:"owner_inbox_on_lead_insert",tgenabled:"O",tgtype:5};
 assert(matchesTriggerMarker(owner,["leads","owner_inbox_on_lead_insert"]));
 assert(!matchesTriggerMarker({...owner,tgtype:7},["leads","owner_inbox_on_lead_insert"]));
 assert(!matchesTriggerMarker({...owner,tgenabled:"D"},["leads","owner_inbox_on_lead_insert"]));
 assert(!matchesTriggerMarker({...owner,tgtype:4},["leads","owner_inbox_on_lead_insert"]));
 const activity={table_name:"crm_lead_activity",trigger_name:"crm_activity_no_update_delete",tgenabled:"O",tgtype:27};
 const marker=["crm_lead_activity","crm_activity_no_update_delete","BEFORE",["UPDATE","DELETE"]];
 assert(matchesTriggerMarker(activity,marker));
 assert(!matchesTriggerMarker({...activity,tgtype:19},marker));
 assert(!matchesTriggerMarker({...activity,tgtype:25},marker));
 assert(!matchesTriggerMarker({...activity,tgtype:31},marker));
 assert(matchesTriggerMarker({table_name:"leads",trigger_name:"public_lead_intake_immutable_fields",tgenabled:"A",tgtype:19},["leads","public_lead_intake_immutable_fields","BEFORE",["UPDATE"]]));
});

