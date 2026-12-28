import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
test("updates archive text cards do not stretch to adjacent media or reorder feed",()=>{
 const css=readFileSync(new URL("../app/(site)/updates/updates.module.css",import.meta.url),"utf8");
 const renderer=readFileSync(new URL("../components/home/updates-archive.tsx",import.meta.url),"utf8");
 assert.match(css,/\.grid>li:has\(> :global\(article\[data-card-layout="text"\]\)\)\{align-self:start\}/);
 assert.match(css,/\.grid>li>:global\(article\[data-card-layout="text"\]\)\{min-block-size:0;height:auto\}/);
 assert.match(renderer,/items\.map\(item=><li key=\{item.key\}>/);
 assert(!/(?:^|[;{])\s*(?:grid-auto-flow\s*:\s*dense|order\s*:\s*-?\d)/u.test(css));
});
