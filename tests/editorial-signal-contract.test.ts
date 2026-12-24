import test from "node:test";
import assert from "node:assert/strict";
import {editorialSignalDto,type EditorialSignalRow} from "../lib/admin/editorial-signal-contract";
const row:EditorialSignalRow={key:"task:42",revision:3,source:"task",source_id:"42",reason:"overdue",target_type:"events",target_id:9,kind:"update",field_key:null,state:"todo",due_at:new Date("2026-12-24T16:00:00Z"),due_date:null,total:1};
test("task signal exact scoped deep link, stable identity, no private text",()=>{
 const dto=editorialSignalDto({...row,private_reason:"secret"} as EditorialSignalRow);
 assert.equal(dto.key,"task:42");assert.equal(dto.revision,3);assert.equal(dto.href,"/admin/editor-tasks?task=42");assert.equal(dto.dueAt,"2026-12-24T16:00:00.000Z");assert(!JSON.stringify(dto).includes("secret"));
});
test("fact signal exact target field and date only",()=>{
 const dto=editorialSignalDto({...row,key:"fact-evidence:7:2",revision:2,source:"fact",source_id:"7",reason:"due_fact",kind:null,field_key:"price",state:"outdated",due_at:null,due_date:"2026-12-25"});
 assert.equal(dto.href,"/admin/fact-evidence?target=events&targetId=9&fieldKey=price");assert.equal(dto.dueLocalDate,"2026-12-25");assert.equal(dto.dueAt,null);
});
test("invalid native ref fails closed instead of fake empty data",()=>{
 assert.throws(()=>editorialSignalDto({...row,target_type:"leads"}));
 assert.throws(()=>editorialSignalDto({...row,source_id:"42&actor=2"}));
});