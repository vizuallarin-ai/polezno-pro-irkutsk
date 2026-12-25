import test from "node:test";
import assert from "node:assert/strict";
import React,{createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {ManagedHeadingsProvider,ManagedText} from "@/components/cms/managed-text";
import {BusinessFaq} from "@/components/business/business-faq";
import {PassportPartnershipEntry} from "@/components/passport/passport-partnership-entry";
import {buildBusinessFormHref,passportPartnerFormHref} from "@/lib/business-form-href";
import {BUSINESS_FAQ} from "@/lib/business-constants";
import {businessFaqForTask,isPassportPartnerContext,PASSPORT_PARTNER_FAQ,PASSPORT_PARTNER_FORM_COPY} from "@/lib/passport-partnership";
import {passportSocialLinks,socialContactLinks} from "@/lib/social-contact";
import {headingByDefault} from "@/lib/public-headings";
Object.assign(globalThis,{React});

test("passport visible secondary action enters the existing form, task preselected and source explicit",()=>{
 const href=passportPartnerFormHref("top"),url=new URL(href,"https://example.invalid");
 assert.equal(url.pathname,"/business");assert.equal(url.hash,"#business-form");assert.equal(url.searchParams.get("taskType"),"partner_program");assert.equal(url.searchParams.get("sourceBlock"),"passport-partnership-top");assert.equal(url.searchParams.get("sourceTitle"),"Паспорт путешественника");
 const old=new URL(passportPartnerFormHref(),"https://example.invalid");assert.equal(old.searchParams.get("sourceBlock"),"passport-partnership");assert.equal(old.hash,"#business-form");assert.equal(buildBusinessFormHref("corporate_event","direction-corporate"),"/business?taskType=corporate_event&sourceBlock=direction-corporate#business-form");
 const html=renderToStaticMarkup(createElement(PassportPartnershipEntry));assert.match(html,/data-passport-partner-entry/);assert.match(html,/Стать партнёром/u);assert(html.includes(href.replaceAll("&","&amp;")));
});
test("explicit partner context selects separate FAQ, generic and other tasks retain corporate managed copy",()=>{
 assert(isPassportPartnerContext("partner_program"));for(const value of [undefined,"training","corporate_event","partner_program ",null,["partner_program"]])assert(!isPassportPartnerContext(value));
 assert.equal(businessFaqForTask("partner_program"),PASSPORT_PARTNER_FAQ);assert.equal(businessFaqForTask(undefined),BUSINESS_FAQ);assert.equal(businessFaqForTask("corporate_event"),BUSINESS_FAQ);
 const key=headingByDefault("businesscopy","heading",BUSINESS_FAQ[0].question)!;assert(key);
 const generic=renderToStaticMarkup(createElement(ManagedHeadingsProvider,{values:{[key]:"Проверенный корпоративный вопрос"}},createElement(BusinessFaq,{heading:createElement(ManagedText,{field:"business_businesspageco_12"})})));assert.match(generic,/Проверенный корпоративный вопрос/u);assert.match(generic,/data-business-faq="general"/);assert.equal((generic.match(/<details\b/g)||[]).length,BUSINESS_FAQ.length);
 const partner=renderToStaticMarkup(createElement(ManagedHeadingsProvider,{values:{[key]:"Проверенный корпоративный вопрос"}},createElement(BusinessFaq,{taskType:"partner_program",heading:"Вопросы о партнёрстве"})));assert.match(partner,/data-business-faq="partner"/);assert(!partner.includes("Проверенный корпоративный вопрос"));assert(!partner.includes('data-content-key="'+key+'"'));assert.equal((partner.match(/<details\b/g)||[]).length,6);assert.match(partner,/Гарантирует\s+ли рекомендация участие/u);assert.match(partner,/не\s+подтверждение партнёрства/u);assert.match(PASSPORT_PARTNER_FORM_COPY.description,/не означает автоматическое участие/u);
});

test("passport social row has Telegram MAX Instagram WhatsApp order, only normalized configured links; global footer groups unchanged",()=>{
 const raw={telegram:"https://t.me/test",max:"https://max.ru/test",instagram:"https://www.instagram.com/test/",whatsapp:"https://wa.me/123",email:"do-not-serialize@example.invalid"};
 const links=passportSocialLinks(raw);assert.deepEqual(links.map(l=>l.brand),["telegram","max","instagram","whatsapp"]);assert(!JSON.stringify(links).includes(raw.email));assert.deepEqual(passportSocialLinks({...raw,max:"https://user:pass@example.invalid/",instagram:"javascript:alert(1)"}).map(l=>l.brand),["telegram","whatsapp"]);assert.deepEqual(passportSocialLinks({}),[]);
 assert.deepEqual(socialContactLinks(raw,true).direct.map(l=>l.brand),["whatsapp"]);assert.deepEqual(socialContactLinks(raw,true).channels.map(l=>l.brand),["telegram","max","instagram"]);
});