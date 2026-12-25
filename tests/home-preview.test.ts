import assert from "node:assert/strict";
import test from "node:test";
import {homePreviewText} from "../lib/home-freshness/home-preview";
test("home excerpt bounded at readable word boundary; archive copy not mutated",()=>{
 const raw="Путешествие по городу. ".repeat(12);
 const result=homePreviewText(raw)!;
 assert(result.length<=113);assert(result.endsWith("…"));assert(raw.startsWith(result.slice(0,-1)));
 assert.equal(homePreviewText("  Короткий \n текст  "),"Короткий текст");assert.equal(homePreviewText(undefined),undefined);
});
