import {strict as assert} from "node:assert";
import test from "node:test";
import React,{createElement} from "react";
import {registerHooks} from "node:module";
import {renderToStaticMarkup} from "react-dom/server";
import type {ExploreMaterialView} from "../lib/explore";

// Standalone Node test uses the actual common component with CSS-module keys.
// Browser integration remains a separate Next/Edge gate.
registerHooks({load(url,ctx,next){
 if(url.endsWith(".module.css"))return {format:"module",shortCircuit:true,source:"export default new Proxy({}, {get:(_target,key)=>String(key)});"};
 return next(url,ctx);
}});
Object.assign(globalThis,{React});
const {MaterialVisualCard}=await import("../components/visual/material-visual-card");
const {EditorialCard}=await import("../components/visual/editorial-card");
function card(title:string,subtitle?:string){
 const material={id:"test",slug:"old-public-slug",category:"history",title,subtitle,excerpt:"Самостоятельное описание материала.",coverUrl:null,source:"cms"} as ExploreMaterialView;
 const actual=MaterialVisualCard({material});
 assert.equal(actual.type,EditorialCard);
 const props=actual.props;
 assert.equal(props.title.props.href,"/explore/old-public-slug");
 assert.equal(props.actions.props.href,"/explore/old-public-slug");
 // Next Link wrapper owns routing; render the exact shared structure with a
 // native anchor replacing only the framework wrapper in this unit process.
 const cardTree=EditorialCard({...props,title:createElement("a",{href:props.title.props.href},props.title.props.children),
  actions:createElement("a",{href:props.actions.props.href},props.actions.props.children)});
 return renderToStaticMarkup(cardTree).replace(/\u00a0/gu," ");
}
test("shared card preserves distinct title, subtitle, summary and permalink",()=>{
 const html=card("Фасадный декор","Новые детали деревянного наследия города");
 assert.match(html,/data-editorial-card="true" data-card-kind="article"/);
 assert.match(html,/href="\/explore\/old-public-slug"/);
 assert.match(html,/<h3[^>]*>.*Фасадный декор.*<\/h3>.*<p class="homeSource">Новые детали деревянного наследия города<\/p>.*<p class="homeSummary"><span[^>]*>Самостоятельное описание материала\.<\/span><\/p>/);
});
test("legacy title with a colon is not split and no empty subtitle is rendered",()=>{
 const title="Тема: город и улицы";
 const html=card(title);
 assert.ok(html.includes(title));assert.ok(!html.includes('class="homeSource"'));
});
