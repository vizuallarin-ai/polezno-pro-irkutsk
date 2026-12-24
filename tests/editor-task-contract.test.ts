import assert from "node:assert/strict";
import test from "node:test";
import {TASK_TARGET_TYPES,taskTarget,taskBigId,parseTaskCommand,parseDueFactKey,allowedTaskTransition,taskDueAt,taskNativeHref,taskNativeVersionHref} from "../lib/admin/editor-task-contract";
const create={action:"create",target:"articles",targetId:null,taskKind:"create",reason:"  Новая статья ",assignedTo:null,priority:"normal",dueDate:"2026-12-25"};
test("allowlisted canonical refs and strict command shape",()=>{
 assert.equal(TASK_TARGET_TYPES.length,14);assert.equal(taskTarget("users"),null);assert.equal(taskTarget("leads"),null);assert.equal(taskTarget("__proto__"),null);
 assert.equal(parseTaskCommand(create)?.action,"create");assert.equal(parseTaskCommand({...create,taskKind:"update"}),null);
 assert.equal(parseTaskCommand({...create,targetId:-1}),null);assert.equal(parseTaskCommand({...create,target:"leads"}),null);
 for(const key of ["actorId","cityId","state","publicationStatus","reviewNativeToken"])assert.equal(parseTaskCommand({...create,[key]:"spoof"}),null);
 assert.equal(parseTaskCommand({...create,dueDate:"2026-02-31"}),null);assert.equal(parseTaskCommand({...create,dueDate:"2101-12-31"}),null);
 assert.equal(taskBigId("9223372036854775808"),null);assert.equal(taskBigId("01"),null);assert.equal(taskBigId("42"),"42");
});
test("due key exact and repeatable, caller cannot supply target/actor with generation",()=>{
 assert.deepEqual(parseDueFactKey("fact-evidence:9:3"),{id:"9",revision:3});
 assert.equal(parseDueFactKey("fact-evidence:0:1"),null);assert.equal(parseDueFactKey("fact-evidence:1:0"),null);assert.equal(parseDueFactKey("fact-evidence:1:2147483648"),null);
 assert.ok(parseTaskCommand({action:"generate_fact",dueKey:"fact-evidence:9:3"}));
 assert.equal(parseTaskCommand({action:"generate_fact",dueKey:"fact-evidence:9:3",target:"events"}),null);
});
test("explicit workflow: editor starts/submits, owner reviews with reason, terminal immutable",()=>{
 assert(allowedTaskTransition("editor","todo","in_progress",null));
 assert(allowedTaskTransition("editor","needs_changes","in_progress",null));
 assert(allowedTaskTransition("editor","in_progress","ready_review",null));
 assert(!allowedTaskTransition("editor","ready_review","done","review"));
 assert(!allowedTaskTransition("editor","ready_review","needs_changes","review"));
 assert(!allowedTaskTransition("editor","todo","cancelled","reason"));
 assert(!allowedTaskTransition("developer","todo","in_progress",null));
 assert(!allowedTaskTransition("admin","todo","done","skip"));
 assert(!allowedTaskTransition("admin","ready_review","done",null));
 assert(allowedTaskTransition("admin","ready_review","needs_changes","reason"));
 assert(allowedTaskTransition("admin","ready_review","done","review"));
 assert(!allowedTaskTransition("admin","done","cancelled","reason"));
 assert(allowedTaskTransition("admin","todo","cancelled","reason"));
});
test("Irkutsk due semantics and canonical native links",()=>{
 assert.equal(taskDueAt("2026-12-25"),"2026-12-25T15:59:59.999Z");
 assert.equal(taskDueAt("2026-12-25",true),"2026-12-24T16:00:00.000Z");
 assert.equal(taskDueAt(null),null);
 assert.equal(taskNativeHref("articles",null),"/admin/collections/articles/create");
 assert.equal(taskNativeHref("places",42),"/admin/collections/places/42");
 assert.equal(taskNativeVersionHref("articles",42,7),"/admin/collections/articles/42/versions/7");
 assert.equal(taskNativeVersionHref("events",42,7),null);
});
