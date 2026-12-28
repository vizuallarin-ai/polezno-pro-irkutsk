import test from "node:test";
import {readFileSync} from "node:fs";
import {PUBLIC_HEADING_DEFAULTS,visibleHeadingText} from "../lib/public-headings";
import assert from "node:assert/strict";
import {visiblePassportHeaderEdge,withoutPassportAboutNumber,withoutPassportEyebrowNumber} from "../lib/passport-header-layout";
test("header edge follows the visible transform, including hide/show and clamping",()=>{
 for(const x of [89,70.5,35,0,-12,-40,0,20,89])assert.equal(visiblePassportHeaderEdge(x),Math.max(0,x));
 assert.equal(visiblePassportHeaderEdge(NaN),0);
});
test("remove only the exact decorative number from the About label",()=>{
 assert.equal(withoutPassportAboutNumber("01 О проекте"),"О проекте");
 assert.equal(withoutPassportAboutNumber("01. О проекте"),"О проекте");
 assert.equal(withoutPassportAboutNumber("О проекте"),"О проекте");
 assert.equal(withoutPassportAboutNumber("010 О проекте"),"010 О проекте");
 assert.equal(withoutPassportAboutNumber("01"),"01");
 assert.equal(withoutPassportAboutNumber("Объект 01"),"Объект 01");
});

test("all three managed Passport eyebrows drop only their own legacy decorative prefix on rendering",()=>{
 const cases=[
  ["passport_passportexperi_02","01","О проекте"],["passport_passportexperi_05","02","Выбор паспорта"],["passport_passportexperi_26","06","Как приобрести"]
 ] as const;
 for(const [field,number,plain] of cases){
  assert.equal(PUBLIC_HEADING_DEFAULTS[field],number+" / "+plain);
  const expected=visibleHeadingText({[field]:plain},field);
  assert.equal(withoutPassportEyebrowNumber(visibleHeadingText({},field),number),expected);
  assert.equal(withoutPassportEyebrowNumber(number+"\u00a0/\u00a0"+plain,number),plain);
  assert.equal(withoutPassportEyebrowNumber(number+"/"+plain,number),plain);
  assert.equal(withoutPassportEyebrowNumber(number+" /",number),number+" /");
  assert.equal(withoutPassportEyebrowNumber("07 / "+plain,number),"07 / "+plain);
  assert.equal(withoutPassportEyebrowNumber(number+"0 / "+plain,number),number+"0 / "+plain);
  assert.equal(withoutPassportEyebrowNumber(plain+" / "+number,number),plain+" / "+number);
  assert.equal(withoutPassportEyebrowNumber(plain,number),plain);
 }
});
test("targeted renderer keeps CMS content keys and versions uses the same content-grid rule as partners and buy",()=>{
 const view=readFileSync(new URL("../components/passport/passport-experience.tsx",import.meta.url),"utf8"),
 css=readFileSync(new URL("../components/passport/passport-actions.module.css",import.meta.url),"utf8");
 for(const [field,number] of [["passport_passportexperi_02","01"],["passport_passportexperi_05","02"],["passport_passportexperi_26","06"]]){
  assert(view.includes('withoutPassportEyebrowNumber(useManagedText("'+field+'"),"'+number+'")'));
  assert(view.includes('data-content-key="'+field+'"'));
 }
 assert.match(view,/<section id="versions" className="passport-versions bg-card"><div className="mx-auto max-w-7xl px-6/);
 assert(css.includes(":global(.sh-public) .atlas > :is(:global(#versions), :global(#partners), :global(#buy)) > :global(.max-w-7xl)"));
 assert.match(css,/width: var\(--page-width\);\s*max-width: none;\s*padding-inline: 0;/);
});
