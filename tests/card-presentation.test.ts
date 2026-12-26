import assert from "node:assert/strict";
import test from "node:test";
import {readCardPresentation,readCardFrame,cardPresentationForMedia,cardCoverMediaId,cardPresentationTransition,validateCardPresentation,cardFrameForDevice,cardFrameImageStyle,cardPresentationProps} from "../lib/card-presentation";
const cover={fit:"cover" as const,x:0,y:100,zoom:2.5};const contain={fit:"contain" as const};const p={v:1 as const,mediaId:11,desktop:cover};
test("explicit per-record framing, no change to default or source Media",()=>{
 assert.equal(validateCardPresentation(null),true);assert.deepEqual(cardPresentationProps(),{});
 assert.deepEqual(readCardPresentation(p),p);assert.notEqual(readCardPresentation(p)?.desktop,p.desktop);
 const other={...p,desktop:{...cover,x:99}};assert.equal(readCardPresentation(other)?.desktop.fit,"cover");assert.deepEqual(readCardPresentation(p),p);
 assert.equal(cardPresentationForMedia(p,11)?.mediaId,11);for(const wrong of [undefined,null,12,"11",{id:11},0,NaN])assert.equal(cardPresentationForMedia(p,wrong),undefined);
});
test("only exact own keys and finite normalized controls pass",()=>{
 for(const val of [NaN,Infinity,-1,101,"50",null])assert.equal(readCardFrame({...cover,x:val}),undefined);
 for(const zoom of [0,.9,2.51,"2"])assert.equal(readCardFrame({...cover,zoom}),undefined);
 for(const bad of [{...p,v:2},{...p,mediaId:0},{...p,mediaId:"11"},{...p,mobile:null},{...p,extra:true},{...p,desktop:{fit:"contain",x:3}},Object.create(p),[],{v:1,mediaId:11}])assert.notEqual(validateCardPresentation(bad),true);
 assert.deepEqual(readCardFrame(contain),contain);assert.equal(readCardFrame({fit:"cover",x:10,y:30,zoom:1,extra:true}),undefined);
});
test("desktop/mobile inheritance and full-contain have shared stable image style",()=>{
 const mobile={...p,mobile:contain};assert.deepEqual(cardFrameForDevice(p,"mobile"),cover);assert.deepEqual(cardFrameForDevice(mobile,"mobile"),contain);
 assert.deepEqual(cardFrameImageStyle(contain),{objectFit:"contain",objectPosition:"50% 50%",transformOrigin:"50% 50%",transform:"scale(1)"});
 const style=cardPresentationProps(mobile).style as Record<string,unknown>;
 assert.equal(style["--card-fit-d"],"cover");assert.equal(style["--card-pos-d"],"0% 100%");assert.equal(style["--card-transform-d"],"scale(2.5)");assert.equal(style["--card-fit-m"],"contain");assert.equal(style["--card-transform-m"],"scale(1)");
});
test("native cover mismatch is fail closed, old crop clears only on cover replacement",()=>{
 assert.equal(cardCoverMediaId(11),11);assert.equal(cardCoverMediaId({id:11}),11);assert.equal(cardCoverMediaId("11"),undefined);assert.equal(cardCoverMediaId({relationTo:"media",value:11}),undefined);
 const prior={cover:11,cardPresentation:p};assert.deepEqual(cardPresentationTransition(prior,{description:"edited"}),{kind:"unchanged"});assert.deepEqual(cardPresentationTransition(prior,{cover:{id:11}}),{kind:"unchanged"});
 assert.deepEqual(cardPresentationTransition(prior,{cover:12}),{kind:"clear"});assert.deepEqual(cardPresentationTransition(prior,{cover:null}),{kind:"clear"});assert.deepEqual(cardPresentationTransition(prior,{cardPresentation:null}),{kind:"clear"});assert.deepEqual(cardPresentationTransition(prior,{cover:12,cardPresentation:p}),{kind:"reject"});
 assert.deepEqual(cardPresentationTransition(prior,{cover:12,cardPresentation:{...p,mediaId:12}}),{kind:"set",value:{...p,mediaId:12}});assert.deepEqual(cardPresentationTransition(undefined,{cardPresentation:p}),{kind:"reject"});
});