import test from "node:test";
import assert from "node:assert/strict";
import {catalogMatch,durationBucket} from "../lib/catalog-search";

test("the two-hour boundary uses numeric CMS data without guessing",()=>{
  assert.equal(durationBucket({duration:120}),"short");assert.equal(durationBucket({duration:121}),"long");assert.equal(durationBucket({}),undefined);
});
test("explicit Russian ranges and combined workshops are understood",()=>{
  assert.equal(durationBucket({durationLabel:"3 часа - 3 часа 30 минут"}),"long");assert.equal(durationBucket({durationLabel:"Экскурсия 1 час 30 минут + мастер-класс 2 часа 30 минут"}),"long");
  assert.equal(durationBucket({durationLabel:"1 час - 3 часа"}),undefined);
  assert.equal(durationBucket({durationLabel:"1 час или 3 часа, требуется сверка."}),undefined);
});
test("search normalizes Russian letters and nonbreaking spaces; empty queries retain all formats",()=>{
  const item={title:"Прогулка с Алёной",description:"Деревянные дома",duration:90};
  assert(catalogMatch(item,"с Аленой","short"));assert(!catalogMatch(item,"Байкал",""));assert(!catalogMatch(item,"","long"));assert(catalogMatch({...item,duration:undefined},"",""));
});

test("separate words can be prefixes in any order, with mixed case, punctuation or a hard space",()=>{
  const item={title:"Иркутская неклассика: часть 1",description:"Авторская прогулка по старому городу",duration:90};
  assert(catalogMatch(item,"НЕКЛАС, иркут","short"));
  assert(catalogMatch(item,"город авторск",""));
  assert(!catalogMatch(item,"иркут блин",""));
  assert(!catalogMatch(item,"неклас иркут","long"));
});

test("the actual compound event name remains findable by its distinctive inner name",()=>{
  const item={title:"ИркутскаяНеКлассика. Часть 1.",description:"",duration:90};
  assert(catalogMatch(item,"неклас иркут",""));
  assert(catalogMatch(item,"НеКлассика",""));
  assert(!catalogMatch(item,"авто неклас",""));
});
