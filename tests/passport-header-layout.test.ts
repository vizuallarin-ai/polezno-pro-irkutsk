import test from "node:test";
import assert from "node:assert/strict";
import {visiblePassportHeaderEdge,withoutPassportAboutNumber} from "../lib/passport-header-layout";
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
