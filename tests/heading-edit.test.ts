import test from "node:test";
import assert from "node:assert/strict";
import type {PayloadRequest} from "payload";
import {getPageField,PAGE_FIELD_REGISTRY} from "@/lib/admin/page-field-registry";
import {canonicalHeadingValue,directHeadingEligible,headingDefault,headingRenderedValue,parseHeadingSave} from "@/lib/admin/heading-edit-contract";
import {acquireHeadingWriteLock,assertHeadingResult,canDirectEdit,checkHeadingScope,headingSnapshot,HeadingConflict,HeadingUnchanged} from "@/lib/admin/heading-edit";
import {buildPagePreviewModel} from "@/lib/admin/page-preview";
const owner={id:1,collection:"users",role:"admin" as const};
const editor={id:2,collection:"users",role:"editor" as const};
const developer={id:3,collection:"users",role:"developer" as const};
const coordinator={id:4,collection:"users",role:"coordinator" as const};
const title="home_hero_title",subtitle="home_hero_subtitle";
const base={[title]:"Первый текст",[subtitle]:"Подзаголовок"};
const token="a".repeat(64);

test("only fixed active registered public heading globals qualify; no record, media or coordinator writes",()=>{
 for(const user of [owner,editor,developer]){assert.ok(canDirectEdit(user,title));assert.ok(canDirectEdit(user,subtitle));}
 assert.equal(canDirectEdit(coordinator,title),false);assert.equal(canDirectEdit({...owner,collection:"travelers"},title),false);assert.equal(canDirectEdit(null,title),false);
 for(const key of ["articles:title","media:editorialCrop","site-settings:authorPhoto","unknown","__proto__"])assert.equal(canDirectEdit(owner,key),false);
 const inactive=PAGE_FIELD_REGISTRY.find(f=>f.state==="inactive")!;assert.equal(directHeadingEligible(inactive),false);
 assert.ok(directHeadingEligible(getPageField(title)));
 assert.equal(buildPagePreviewModel(coordinator),null);
 assert.ok(buildPagePreviewModel(editor)?.fields.find(f=>f.id===title)?.directEdit);
 assert.equal(buildPagePreviewModel(editor)?.fields.find(f=>f.id==="articles:title")?.directEdit,false);
});
test("request shape exact, LF canonical normalization/reset and native size/control limits",()=>{
 assert.deepEqual(parseHeadingSave({field:title,expected:token,value:"  Первая\r\nВторая  "}),{field:title,expected:token,value:"Первая\nВторая"});
 assert.equal(parseHeadingSave({field:title,expected:token,value:" \r\n "})?.value,headingDefault(title));
 for(const value of [null,12,"x".repeat(601),"a\n".repeat(12)+"b","bad\u0000text"])assert.equal(parseHeadingSave({field:title,expected:token,value}),null);
 assert.equal(parseHeadingSave({field:"articles:title",expected:token,value:"x"}),null);
 assert.equal(parseHeadingSave({field:title,expected:"wrong",value:"x"}),null);
 assert.equal(parseHeadingSave({field:title,expected:token,value:"x",context:{}}),null);
});
test("field token represents canonical value only, unrelated edits preserve it, rendered hash is independent",()=>{
 const a=headingSnapshot(title,base);
 assert.equal(a.version,headingSnapshot(title,{...base,[subtitle]:"Другой подзаголовок"}).version);
 assert.notEqual(a.version,headingSnapshot(title,{...base,[title]:"Другой заголовок"}).version);
 assert.equal(a.version,headingSnapshot(title,{...base,[title]:"  Первый текст "}).version);
 assert.equal(canonicalHeadingValue(title,{}),headingDefault(title));
 const s=headingSnapshot(title,{[title]:"Первая\nВторая"});assert.equal(headingRenderedValue(title,s.value),"Первая\nВторая");assert.match(s.renderedHash,/^[a-f0-9]{64}$/);
});
test("scoped optimistic guard rejects stale expected token, unchanged writes, missing lock and unrelated changes",()=>{
 const current=headingSnapshot(title,base);
 const command={field:title,expected:current.version,value:"Новый текст",locked:true,checked:false};
 checkHeadingScope(command,base,{...base,[title]:command.value});assert.equal(command.checked,true);
 assert.equal(assertHeadingResult(command,{...base,[title]:command.value}).value,command.value);
 assert.throws(()=>assertHeadingResult(command,{...base,[title]:command.value,[subtitle]:"unexpected"}),/Unrelated heading changed/);
 assert.throws(()=>assertHeadingResult(command,{[title]:command.value}),/Unrelated heading changed/);
 assert.throws(()=>checkHeadingScope({...command,checked:false,locked:false},base,{[title]:command.value}),/lock unavailable/i);
 assert.throws(()=>checkHeadingScope({...command,checked:false}, {...base,[title]:"Конкурентное изменение"},{[title]:command.value}),HeadingConflict);
 assert.throws(()=>checkHeadingScope({...command,checked:false,value:base[title]},base,{[title]:base[title]}),HeadingUnchanged);
 assert.throws(()=>checkHeadingScope({...command,checked:false},base,{...base,[subtitle]:"Не относящееся к полю изменение"}),/Unexpected heading change/);
 const independent={...command,checked:false};
 checkHeadingScope(independent,{...base,[subtitle]:"Сохранён другим редактором"},{[title]:command.value,[subtitle]:"Сохранён другим редактором"});
 assert.ok(independent.checked);
});
test("advisory lock must execute inside the exact active transaction, with bounded busy result",async()=>{
 let executed=0;
 const req={transactionID:"tx1",payload:{db:{sessions:{tx1:{db:{execute:async()=>{executed++;return executed===1?{rows:[{transaction_isolation:"read committed"}]}:{rows:[{acquired:true}]};}}}},drizzle:{execute:async()=>{throw Error("pooled connection must not be used");}}}}} as unknown as PayloadRequest;
 await acquireHeadingWriteLock(req,1);assert.equal(executed,2);
 await assert.rejects(acquireHeadingWriteLock({...req,transactionID:"missing"} as PayloadRequest,1),/transaction unavailable/i);
 const busy={transactionID:"tx2",payload:{db:{sessions:{tx2:{db:{execute:async()=>({rows:[{transaction_isolation:"read committed",acquired:false}]})}}}}}} as unknown as PayloadRequest;
 await assert.rejects(acquireHeadingWriteLock(busy,1),/write busy/i);
 const stale={transactionID:"tx3",payload:{db:{sessions:{tx3:{db:{execute:async()=>({rows:[{transaction_isolation:"repeatable read"}]})}}}}}} as unknown as PayloadRequest;
 await assert.rejects(acquireHeadingWriteLock(stale,1),/isolation unavailable/i);
});
