import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { partnerDetailHref, selectPublishedPartner, shortStampTitles, splitStampConditions, passportPartnerPresentation, passportStampCountLabel, passportPartnerPage, passportDirectoryHref, passportPartnerReturnHref } from "../lib/passport-partner-presentation";
import { projectPublishedPartner } from "../lib/partner-public-projection";

test("canonical numeric detail selects only the same published DTO", () => {
  const valid = projectPublishedPartner({ id: 12, status: "published", name: "Партнёр", privateNote: "private" }, new Map())!;
  assert.equal(partnerDetailHref("12"), "/passport/partners/12");
  for (const id of ["", "0", "012", "-12", "12e1", "12/7", "9007199254740992", "demo"]) assert.equal(partnerDetailHref(id), null);
  assert.equal(selectPublishedPartner([valid], "12"), valid);
  assert.equal(selectPublishedPartner([valid], "13"), null);
  assert.equal(selectPublishedPartner([{...valid, status: "draft"}], "12"), null);
  assert.equal(selectPublishedPartner([{...valid, demo: true}], "12"), null);
  assert.equal(selectPublishedPartner([valid, valid], "12"), null);
  assert.equal(projectPublishedPartner({ id: 12, status: "draft", name: "Скрытый" }, new Map()), null);
  assert.equal("privateNote" in valid, false);
});
test("explicit stamp title lines are preserved; unstructured content stays in detail", () => {
  const conditions = [
    "Полезно.про.иркутск\nИРКУТСК\nУсловия получения печатей уточняйте у Алёны.",
    "Печать «Ареал»\nУсловия получения печати уточняйте перед посещением.",
    "Печать Дома Волконских\nУсловия получения печати уточняйте перед посещением.",
    "Печать Дома Трубецких\nУсловия получения печати уточняйте перед посещением.",
    "Печать Дома архитектора\nУсловия получения печати уточняйте перед посещением.",
  ];
  assert.deepEqual(conditions.map(shortStampTitles), [
    ["Полезно.про.иркутск", "ИРКУТСК"], ["Печать «Ареал»"], ["Печать Дома Волконских"],
    ["Печать Дома Трубецких"], ["Печать Дома архитектора"],
  ]);
  assert.equal(conditions.flatMap(shortStampTitles).length, 6);
  assert.deepEqual(shortStampTitles("Произвольное описание условий"), []);
  assert.deepEqual(shortStampTitles("Условия получения печати уточняются"), []);
});
test("detail and compact card retain catalog anchor, original details, route and safe public source", () => {
  const card = readFileSync("components/passport/passport-partner-card.tsx", "utf8");
  const page = readFileSync("app/(partner-detail)/passport/partners/[id]/page.tsx", "utf8");
  assert.match(page, /getPublishedPassportData\(\)/);
  assert.match(page, /selectPublishedPartner\(data\.partners, id\)/);
  assert.match(page, /if \(!partner \|\| !data\) notFound\(\)/);
  assert.match(page, /href=\{passportPartnerReturnHref\(data\.partners,id\)\}/);
  assert.match(card, /id=\{`stamp-/);
  assert.match(card, /preview \|\| p\.demo \|\| p\.status !== "published"/);
  for (const field of ["description", "stampConditions", "benefits", "benefitConditions", "openingHours", "routeHref", "routeTitle"]) assert.ok(card.includes("p."+field));
  assert.match(card, /NavigatorIconLinks/);
});

test("partner detail alone uses established non-streamed public group to allow true HTTP 404", () => {
  const layout = readFileSync("app/(partner-detail)/layout.tsx", "utf8");
  const missing = readFileSync("app/(partner-detail)/not-found.tsx", "utf8");
  assert.match(layout, /export \{ default, generateMetadata, viewport \} from "@\/app\/\(site\)\/layout"/);
  assert.match(missing, /export \{ default, metadata \} from "@\/app\/\(site\)\/not-found"/);
  for (const path of ["app/(partner-detail)/loading.tsx", "app/(partner-detail)/passport/loading.tsx", "app/(partner-detail)/passport/partners/loading.tsx", "app/(partner-detail)/passport/partners/[id]/loading.tsx", "app/(site)/passport/partners/[id]/page.tsx"]) assert.equal(existsSync(path), false, path);
  assert.equal(existsSync("app/(site)/loading.tsx"), true, "unrelated site loading stays intact");
});


test("owner display separates brand, person and existing contact without changing native record",()=>{
 const p=projectPublishedPartner({id:1,status:"published",name:"Полезно.про.иркутск / Ямщикова Алёна"},new Map())!;
 assert.deepEqual(passportPartnerPresentation(p),{title:"Полезно про Иркутск",byline:"Алёна Ямщикова",contactHref:"/contact#lead-form"});
 for(const row of [{...p,id:"2"},{...p,status:"draft"},{...p,demo:true},{...p,name:"Другой партнёр"}])assert.equal(passportPartnerPresentation(row).contactHref,null);
 assert.equal(p.name,"Полезно.про.иркутск / Ямщикова Алёна");
 assert.deepEqual([0,1,2,5,11,21,24].map(passportStampCountLabel),[null,"1 печать","2 печати","5 печатей","11 печатей","21 печать","24 печати"]);
});
test("directory pagination and old stamp links remain bounded and exact for 100 partners",()=>{
 const partners=Array.from({length:100},(_,i)=>projectPublishedPartner({id:i+1,status:"published",name:`Partner ${i+1}`},new Map())!);
 assert.deepEqual(passportPartnerPage(100,999),{page:9,pages:9,start:96,end:108});
 assert.deepEqual(passportPartnerPage(0,-1),{page:1,pages:1,start:0,end:12});
 assert.equal(passportPartnerReturnHref(partners,"6"),"/passport#stamp-6");
 assert.equal(passportPartnerReturnHref(partners,"7"),"/passport/partners#stamp-7");
 assert.equal(passportPartnerReturnHref(partners,"100"),"/passport/partners?page=9#stamp-100");
 assert.equal(passportDirectoryHref({query:"  тест ",category:"3",version:"adult",page:2}),"/passport/partners?q=%D1%82%D0%B5%D1%81%D1%82&category=3&version=adult&page=2");
});


test("stamp titles and conditions are separate without losing original visitor safety note",()=>{
 const raw="Печать Дома архитектора\nУсловия получения печати уточняйте перед посещением.\nДля проставления печати необходимо подняться на третий этаж. Будьте осторожны: лестница старая, деревянная.";
 const result=splitStampConditions(raw);
 assert.deepEqual(result,{titles:["Печать Дома архитектора"],conditions:raw.split("\n").slice(1).join("\n"),structured:true});
 const owner="Полезно.про.иркутск\nИРКУТСК\nУсловия получения печатей уточняйте у Алёны.";
 assert.deepEqual(splitStampConditions(owner),{titles:["Полезно.про.иркутск","ИРКУТСК"],conditions:"Условия получения печатей уточняйте у Алёны.",structured:true});
 assert.deepEqual(splitStampConditions("Свободный текст без структуры"),{titles:[],conditions:"Свободный текст без структуры",structured:false});
 assert.deepEqual(splitStampConditions(""),{titles:[],conditions:"",structured:false});
});
