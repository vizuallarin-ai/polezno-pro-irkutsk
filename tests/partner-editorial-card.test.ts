import assert from "node:assert/strict";
import test from "node:test";
import React,{createElement} from "react";
import "./register-css-module-stub.mjs";
import {renderToStaticMarkup} from "react-dom/server";
import {readFileSync} from "node:fs";
import {projectPublishedPartner} from "../lib/partner-public-projection";
import {formatPublicTextFields} from "../lib/typography/russian";
import {attachR1PassportStamps,passportStampHref} from "../lib/route-passport-stamps";
import type {Route} from "../lib/data/routes";
import {compactStampConditionText,splitStampConditions,shortStampTitles} from "../lib/passport-partner-presentation";
import type {PassportPartner} from "../components/passport/passport-experience";
Object.assign(globalThis,{React});
const {PassportPartnerCard,PassportPartnerDetails}=await import("../components/passport/passport-partner-card");
const {EditorialCard,EditorialCardAction}=await import("../components/visual/editorial-card");

// Standalone render uses only native analogues of already-projected Next
// Image/Link nodes. The actual component tree and props remain under test.
function nativeNodes(node:React.ReactNode):React.ReactNode{
 if(Array.isArray(node))return React.Children.map(node,nativeNodes);
 if(!React.isValidElement(node))return node;
 const props=node.props as {src?:string;alt?:string;width?:number;height?:number;href?:string;className?:string;children?:React.ReactNode;[key:string]:unknown};
 if(node.type===EditorialCardAction)return nativeNodes(EditorialCardAction(node.props as Parameters<typeof EditorialCardAction>[0]));
 if(typeof node.type==="object"&&typeof props.src==="string"&&typeof props.alt==="string")return createElement("img",{src:props.src,alt:props.alt,width:props.width,height:props.height,className:props.className});
 if(typeof node.type==="object"&&typeof props.href==="string")return createElement("a",{href:props.href,className:props.className,"aria-label":props["aria-label"],"data-card-action":props["data-card-action"]},nativeNodes(props.children));
 return React.cloneElement(node as React.ReactElement<{children?:React.ReactNode}>,{},nativeNodes(props.children));
}
const text=(node:React.ReactNode)=>renderToStaticMarkup(nativeNodes(node));
const fixture=(extra:Record<string,unknown>={}):PassportPartner=>{
 const p=projectPublishedPartner({id:9,status:"published",name:"Тестовый партнёр",category:3,description:"Точное описание",address:"Иркутск, Тестовая улица, 4",adult:true,child:true,stampConditions:"Печать\nУсловия получения печати: Точные условия.",benefits:"Точное преимущество",benefitConditions:"Условия согласованы",openingHours:"10:00–18:00",...extra},new Map([["3","Музей"]]));
 assert.ok(p);return p;
};
const shell=(p:PassportPartner)=>{
 const result=PassportPartnerCard({partner:p,preview:false});assert(result);assert.equal(result.type,EditorialCard);
 return result.props as Parameters<typeof EditorialCard>[0];
};
const render=(p:PassportPartner)=>text(EditorialCard(shell(p)));

test("only published canonical partner cards enter the shared shell and preserve native fragment anchors",()=>{
 const p=fixture(),props=shell(p),html=render(p);
 assert.equal(props.kind,"partner");assert.equal(props.id,"stamp-9");assert.equal(props.partnerCatalogCard,true);assert.equal(props.dataKey,undefined);
 for(const marker of ['id="stamp-9"','data-editorial-card="true"','data-partner-catalog-card="true"','data-card-kind="partner"','data-card-layout="text"','homeCard','textCard','homeTitle','homeActions','Партнёр Паспорта','Музей','Точное описание','Точные условия.','href="/passport/partners/9"','data-card-action="primary"'])assert.ok(html.includes(marker),marker);
 assert.equal((html.match(/<article\b/gu)||[]).length,1);assert.doesNotMatch(html,/data-fresh-key|data-home-media|<figure|Условия получения печати:/u);
 assert.equal((html.match(/<dt>/gu)||[]).length,3);assert.equal((html.match(/<dd\b/gu)||[]).length,3);
 for(const invalid of [{...p,status:"draft"},{...p,status:"hidden"},{...p,status:"archived"},{...p,demo:true},{...p,id:"012"}])assert.equal(PassportPartnerCard({partner:invalid,preview:false}),null);
 for(const preview of [p,{...p,status:"draft"},{...p,demo:true}]){const result=PassportPartnerCard({partner:preview,preview:true});assert.equal(result?.type,PassportPartnerDetails);assert.equal(result?.props.preview,true);}
});

test("compact and detail condition text is display-only and never strips a sentence or unstructured value",()=>{
 const cases:[string,string][]=[
  ["Печать\nУсловия получения печати: При предъявлении паспорта.","При предъявлении паспорта."],
  ["Первая\nВторая\nУсловия получения печатей:\nИзначальное условие.\nВторая строка.","Изначальное условие.\nВторая строка."],
  ["Печать\nУсловия получения печати уточняются перед посещением.","Условия получения печати уточняются перед посещением."],
  ["Печать\nУсловия получения печати:Без пробела.","Условия получения печати:Без пробела."],
  ["Печать\nУсловия получения ПЕЧАТИ: Необычная авторская запись.","Условия получения ПЕЧАТИ: Необычная авторская запись."],
  ["Печать\nУсловия получения печати:","Условия получения печати:"],
  ["Условия получения печати: Неструктурированный текст.","Условия получения печати: Неструктурированный текст."],
  ["Авторский текст. Условия получения печати: Не в начале.","Авторский текст. Условия получения печати: Не в начале."]
 ];
 for(const [raw,expected] of cases){
  const part=splitStampConditions(raw),snapshot={...part,titles:[...part.titles]};
  assert.equal(compactStampConditionText(part),expected,raw);assert.deepEqual(part,snapshot);
  const p=fixture({stampConditions:raw});
  const detail=text(PassportPartnerDetails({partner:p,detail:true}));
  assert.ok(detail.includes(expected),raw);
  if(expected!==part.conditions)assert.ok(!detail.includes(part.conditions),raw);
  for(const title of part.titles)assert.ok(detail.includes(title),raw);
  assert.equal(p.stampConditions,raw);
 }
 const raw=cases[0][0];const p=fixture({id:3,stampConditions:raw});p.routeHref="/map/test-route#point-12";p.routeTitle="Тестовый маршрут";
 const original=p.stampConditions;
 assert.match(render(p),/При предъявлении паспорта\./u);assert.equal(p.stampConditions,original);
 const detail=text(PassportPartnerDetails({partner:p,detail:true}));
 assert.match(detail,/<dt>Условия получения<\/dt>/u);
 assert.doesNotMatch(detail,/Условия получения печати: При предъявлении паспорта\./u);
 assert.match(detail,/При предъявлении паспорта\./u);
 assert.match(detail,/href="\/map\/test-route#point-12"/u);
 assert.equal(p.id,"3");assert.equal(p.stampConditions,original);
});

test("five synthetic partners and six stamp titles retain owner alias, native navigation, exact benefit and promo detail",()=>{
 const data=[
  fixture({id:1,name:"полезно.про.иркутск / ямщикова алёна",stampConditions:"Полезно.про.иркутск\nИркутск\nУсловия получения печатей уточняются.",address:"",stampLocation:"Мобильный партнёр"}),
  fixture({id:2,name:"Ареал",address:"Иркутск, Пионерский переулок, 3",stampConditions:"Печать Ареал\nУсловия получения печати: При посещении.",benefits:"Скидка 10% на все украшения.",benefitConditions:"На сайте промокод полезнопроиркутск"}),
  fixture({id:3,name:"Дом Волконских",stampConditions:"Печать дома Волконских\nУсловия получения печати уточняются.",benefits:"-"}),
  fixture({id:4,name:"Дом Трубецких",stampConditions:"Печать дома Трубецких\nУсловия получения печати уточняются.",benefits:"-"}),
  fixture({id:5,name:"Дом архитектора",stampConditions:"Печать дома архитектора\nУсловия получения печати: Подняться на третий этаж. Осторожно на старой деревянной лестнице.",benefits:"-"})
 ];
 const count=data.flatMap(p=>shortStampTitles(p.stampConditions));assert.equal(data.length,5);assert.equal(count.length,6);
 const html=data.map(render).join("");assert.equal((html.match(/data-partner-catalog-card="true"/gu)||[]).length,5);
 for(const title of count)assert.ok(html.includes(title),title);
 const owner=render(data[0]);assert.match(owner,/Полезно про Иркутск/u);assert.match(owner,/Алёна Ямщикова/u);assert.match(owner,/2 печати/u);assert.match(owner,/href="\/contact#lead-form"/u);assert.doesNotMatch(owner,/data-navigator-yandex|data-navigator-gis/u);
 const areal=render(data[1]);for(const marker of ['https://yandex.ru/maps/-/CXh6NLOt','https://2gis.ru/irkutsk/firm/70000001074553978','Скидка 10% на все украшения.','10:00–18:00','data-navigator-yandex','data-navigator-gis'])assert.ok(areal.includes(marker),marker);
 assert.match(text(PassportPartnerDetails({partner:data[1],detail:true})),/На сайте промокод полезнопроиркутск/u);
 assert.match(render(data[4]),/Осторожно на старой деревянной лестнице\./u);
 const ownerDetail=text(PassportPartnerDetails({partner:data[0],detail:true}));
 for(const title of shortStampTitles(data[0].stampConditions))assert.ok(ownerDetail.includes(title));
 assert.match(ownerDetail,/2 печати/u);
 const architectDetail=text(PassportPartnerDetails({partner:data[4],detail:true}));
 assert.match(architectDetail,/Подняться на третий этаж\. Осторожно на старой деревянной лестнице\./u);
 assert.doesNotMatch(architectDetail,/Условия получения печати: Подняться/u);
 const actions=React.Children.toArray((shell(data[0]).actions as React.ReactElement<{children:React.ReactNode}>).props.children).filter(React.isValidElement) as React.ReactElement<Parameters<typeof EditorialCardAction>[0]>[];
 assert.equal(actions.length,2);assert(actions.every(action=>action.type===EditorialCardAction));
 assert.equal(actions[0].props.href,"/contact#lead-form");assert.equal(actions[1].props.href,"/passport/partners/1");assert.equal(actions[1].props.prefetch,false);assert.equal(actions[1].props.primary,true);
});

test("only an existing small public logo is retained, no dummy artwork or unapproved wide cover",()=>{
 const logo="/api/media/file/synthetic-logo.webp";
 const p=fixture({logo:{visibility:"public",url:logo}});const html=render(p);
 assert.match(html,/src="\/api\/media\/file\/synthetic-logo\.webp"/u);assert.match(html,/width="52" height="52"/u);
 assert.doesNotMatch(html,/data-home-media|<figure/u);
 const privateLogo=render(fixture({logo:{visibility:"private",url:logo}}));assert.doesNotMatch(privateLogo,/synthetic-logo/u);
 const unapproved=text(EditorialCard({kind:"partner",label:"Партнёр",title:"Партнёр",media:{url:"/api/media/file/unapproved.webp",width:1920,height:1080},actions:null}));
 assert.match(unapproved,/data-card-layout="text"/u);assert.doesNotMatch(unapproved,/unapproved\.webp|data-home-media|data-partner-catalog-card/u);
 const other=text(EditorialCard({kind:"event",label:"Событие",title:"Событие",partnerCatalogCard:true,actions:null}));assert.doesNotMatch(other,/data-partner-catalog-card/u);
});

test("shared shell is scoped to catalog; existing native layout, filter and anchor recovery contracts remain",()=>{
 const root=new URL("../",import.meta.url),read=(f:string)=>readFileSync(new URL(f,root),"utf8");
 const css=read("components/passport/passport-partner.module.css"),shared=read("components/visual/editorial-card.module.css"),card=read("components/passport/passport-partner-card.tsx");
 assert.match(css,/:global\(#partners\) :has\(> \.compactCard\)/u);assert.match(css,/\.directoryGrid \.compactCard:target/u);assert.match(css,/\.compactCard\.compactCard \{[^}]*scroll-margin-top: calc\(var\(--sh-header-panel-height, 5\.5rem\) \+ 4\.5rem\)/u);
 assert.match(css,/@media \(min-width: 768px\)/u);assert.match(css,/@media \(min-width: 1200px\)/u);assert.doesNotMatch(css,/\.compactCard h3|\.compactCard[^{}]*\{[^}]*padding:/u);
 assert.match(shared,/\.homeActions a\{min-height:44px/u);assert.match(shared,/\.homeCard\{/u);assert.match(shared,/\.textCard\s*\{/u);
 assert.match(card,/data-partner-detail=\{detail \|\| undefined\}/u);assert.match(read("components/passport/partner-hash-recovery.ts"),/article\[data-partner-catalog-card\]/u);
 assert.match(read("lib/home-freshness/policy.ts"),/export type FreshKind = "event" \| "article" \| "press" \| "route" \| "photo-day";/u);
});

test("partner public display labels capitalise the Passport project without transforming source conditions",()=>{
 const source=readFileSync(new URL("../components/passport/passport-partner-card.tsx",import.meta.url),"utf8");
 assert.doesNotMatch(source,/паспорт[а-яё]*/u);
 const p=fixture({stampConditions:"Печать\nУсловия получения печати: При предъявлении паспорта."});
 const original=p.stampConditions;
 assert(render(p).includes("При предъявлении паспорта."));
 assert.equal(p.stampConditions,original);
 assert(render(p).includes("Партнёр Паспорта"));
});

// Partner textareas remain plain text; LF/CRLF and intentional blank lines
// survive projection, typography and both presentation variants.
test("partner textarea line breaks and paragraph gaps stay visible in compact and detailed cards",()=>{
 const p=fixture({
  description:"Первая строка описания\n\nВторая строка описания",
  stampConditions:"Печать\r\nУсловия получения печати: Первое условие\r\n\r\nВторое условие\r\n<b>Текст</b>",
  benefits:"Первая скидка\n\nВторое преимущество",
  benefitConditions:"Первое правило\r\n\r\nВторое правило"
 });
 const original={...p};
 const prepared=formatPublicTextFields(p),card=render(prepared),detail=text(PassportPartnerDetails({partner:prepared,detail:true}));
 for(const html of [card,detail]){
  assert.ok(html.includes("Первая строка описания\n\nВторая строка описания"));
  assert.ok(html.includes("Первое условие\n\nВторое условие"));
  assert.ok(html.includes("Первая скидка\n\nВторое преимущество"));
  assert.ok(html.includes("&lt;b&gt;Текст&lt;/b&gt;"));assert.doesNotMatch(html,/<b>Текст<\/b>/u);
  assert.ok((html.match(/class="[^"]*multilineCopy[^"]*"/gu)||[]).length>=3);
 }
 assert.ok(detail.includes("Первое правило\r\n\r\nВторое правило"));
 assert.equal((detail.match(/class="[^"]*multilineCopy[^"]*"/gu)||[]).length,4);
 assert.deepEqual(p,original);
 assert.equal(prepared.stampConditions,p.stampConditions);
 assert.equal(prepared.benefitConditions,p.benefitConditions);
 const css=readFileSync(new URL("../components/passport/passport-partner.module.css",import.meta.url),"utf8");
 assert.match(css,/\.multilineCopy\s*\{[^}]*white-space:\s*pre-line;[^}]*overflow-wrap:\s*anywhere;[^}]*min-width:\s*0;/u);
 const routeRenderer=readFileSync(new URL("../components/routes/r1-route-explorer.tsx",import.meta.url),"utf8");
 assert.match(routeRenderer,/<p className="whitespace-pre-line">\{point\.passportStamp\.stampConditions\}<\/p>/u);
 const routeCss=readFileSync(new URL("../components/routes/r1-route-explorer.module.css",import.meta.url),"utf8");
 assert.match(routeCss,/\.stop\{[^}]*overflow-wrap:anywhere/u);
});
test("existing route stamp projection preserves exact multiline conditions and link identity",()=>{
 const full="Печать Дома Волконских\r\nУсловия получения печати: Первая строка\r\n\r\nВторая строка";
 const route={id:"2",slug:"sekrety-karla-marksa-chast-1",points:[{id:"6b2e334454dca2abc31bfbd7",title:"Дом-музей Волконских",coordinates:{lat:52.2876492,lng:104.3048253}}]} as Route;
 const raw={id:"11",name:"Дом Волконских",address:"Иркутск, пер. Волконского, 10",status:"published",stampConditions:full};
 const projected=attachR1PassportStamps(route,[raw]).points[0].passportStamp;
 assert(projected);assert.equal(projected.stampConditions,full);assert.equal(passportStampHref(projected),"/passport#stamp-11");
 assert.equal(raw.stampConditions,full);assert.equal(route.points[0].passportStamp,undefined);
});


test("partner detail actions have a scoped reflow constraint without changing links or text",()=>{
 const p=fixture({url:"https://example.test/partner"});
 const html=text(PassportPartnerDetails({partner:{...p,routeHref:"/map/synthetic-route",routeTitle:"Synthetic route"},detail:true}));
 assert.match(html,/href="\/map\/synthetic-route"[^>]*class="[^"]*detailAction|class="[^"]*detailAction[^"]*"[^>]*href="\/map\/synthetic-route"/u);
 assert.match(html,/href="https:\/\/example\.test\/partner"[^>]*class="[^"]*detailAction|class="[^"]*detailAction[^"]*"[^>]*href="https:\/\/example\.test\/partner"/u);
 assert.equal((html.match(/detailAction/gu)||[]).length,2);
 const css=readFileSync(new URL("../components/passport/passport-partner.module.css",import.meta.url),"utf8");
 assert.match(css,/\.detailAction\.detailAction\s*\{[^}]*display:\s*block;[^}]*max-inline-size:\s*100%;[^}]*min-inline-size:\s*0;[^}]*min-block-size:\s*44px;[^}]*white-space:\s*normal;[^}]*overflow-wrap:\s*anywhere;/u);
 assert.match(css,/@media \(max-width: 420px\)\s*\{\s*\.detailAction\.detailAction, \.compactCard \[data-card-action\]\s*\{\s*padding-inline:\s*min\(1\.35rem, 5vw\);/u);
 const scoped=css.slice(css.indexOf(".detailAction.detailAction"));
 assert.doesNotMatch(scoped,/font-size|line-clamp|text-overflow|overflow:\s*hidden|display:\s*none/u);
});
