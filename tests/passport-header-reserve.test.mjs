import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const hook=read("components/passport/passport-header-edge.ts"),css=read("components/passport/passport-actions.module.css");
test("measured static header height remains available below the desktop stack breakpoint",()=>{
 assert.match(hook,/const height=passportStackHeaderHeight\(header.getBoundingClientRect\(\).height\);[\s\S]*?setProperty\("--passport-fixed-header-height",height\+"px"\)[\s\S]*?if\(!desktop.matches\)/);
 assert.match(hook,/scope.style.removeProperty\("--passport-fixed-header-height"\);clear\(\)/);
 assert.match(hook,/resize\?\.observe\(header\)/);
});
test("compact reserve is positive delta only, with existing hero inset counted once",()=>{
 assert.match(css,/@media \(max-width: 767px\) \{\s*:global\(\.sh-public\) \.atlas \{\s*padding-top: max\(5rem, calc\(var\(--passport-fixed-header-height, 0px\) \+ 8px - 1\.25rem\)\);/);
 const kicker=(root,height)=>Math.max(5*root,height+8-1.25*root)+1.25*root;
 assert.equal(kicker(16,82.15625),100);assert.equal(kicker(32,216.328125),224.328125);
});
test("narrow partnership label reclaims padding without shrinking type or target",()=>{
 assert.match(css,/container: passport-partnership \/ inline-size/);
 assert.match(css,/@container passport-partnership \(width < 12rem\)[\s\S]*?padding-inline: 1rem;[\s\S]*?min-height: 44px;[\s\S]*?word-break: normal;/);
});
