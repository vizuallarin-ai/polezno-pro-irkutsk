import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const page=read("app/(owner-control)/owner-control/inbox/page.tsx"),ownerCss=read("app/(owner-control)/owner-control/owner-control.module.css"),workspace=read("payload/components/CoordinatorWorkspace.tsx"),css=read("payload/components/coordinator-workspace.module.css");
const start=css.indexOf("/* The owner PWA has a narrower app card"),end=css.indexOf("/* Hide the previous document synchronously");
assert(start>=0&&end>start);const additions=css.slice(start,end);

test("the lead page alone moves secondary settings below the tablet queue",()=>{
 assert.match(page,/className=\{leads\?`\$\{styles.grid\} \$\{styles.leadGrid\}`:styles.grid\}/);
 assert.match(ownerCss,/@media\(max-width:1023px\)\{\.leadGrid\{grid-template-columns:minmax\(0,1fr\);gap:20px\}\}/);
 assert.match(ownerCss,/\.grid\{display:grid;grid-template-columns:minmax\(0,1.8fr\) minmax\(0,1fr\)/);
 assert.match(page,/roleOf\(user as UserWithRole\) !== "admin"/);assert.match(page,/user.collection !== "users"/);
 assert.match(page,/<CoordinatorWorkspace ownerId=\{Number\(user.id\)\}/);
});
test("shared CRM additions are opt-in boolean owner UI markers, not role identity or customer data",()=>{
 assert.match(workspace,/data-owner-control-workspace=\{ownerId!==undefined\?"true":undefined\}/);
 assert.match(workspace,/data-owner-bucket=\{ownerId!==undefined\?b.value:undefined\}/);
 const selectors=additions.split("\n").map(x=>x.trim()).filter(x=>x.startsWith("."));
 assert(selectors.length>=18);assert(selectors.every(x=>x.startsWith('.workspace[data-owner-control-workspace="true"]')),selectors);
 assert.doesNotMatch(additions,/display\s*:\s*none|overflow\s*:\s*(?:hidden|clip)|clip-path|visibility\s*:/);
});
test("owner native controls fit and preserve readable unclipped labels and minimum targets",()=>{
 assert.match(additions,/grid-template-columns:minmax\(0,1fr\);padding:0/);
 assert.match(additions,/:is\(button,input,select\) \{box-sizing:border-box;min-width:0;max-width:100%/);
 assert.match(css,/min-height:44px;max-width:100%/);
 assert.match(additions,/\.detail label :is\(select,input:not\(\[type="checkbox"\]\)\) \{width:100%/);
 assert.match(additions,/\.contactEvidence :is\(select,input:not\(\[type="checkbox"\]\)\) \{width:100%/);
 assert.match(additions,/\.contactEvidence \.attestation \{display:grid;grid-template-columns:20px minmax\(0,1fr\);align-items:start;gap:8px;min-height:44px;cursor:pointer/);
 assert.match(css,/outline:2px solid var\(--theme-elevation-800\);outline-offset:2px/);
 assert.match(additions,/\.summary \{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(additions,/\.summary button \{width:100%;overflow-wrap:normal;word-break:normal/);
 assert.match(additions,/\.summary button:is\(\[data-owner-bucket="booked"\],\[data-owner-bucket="unscheduled"\]\) \{grid-column:1\/-1/);
});
test("synchronous owner concealment remains the final cascade and is unchanged",()=>{
 assert.match(css.slice(end),/\.contextNotice \{ display:none; \}\s*\.workspace\[data-owner-suspended="true"\] > :not\(\.contextNotice\) \{ display:none; \}\s*\.workspace\[data-owner-suspended="true"\] > \.contextNotice \{ display:block; \}\s*$/);
 assert(workspace.includes('setAttribute("data-owner-suspended","true")'));
 assert(workspace.includes('removeAttribute("data-owner-suspended")'));
 assert(workspace.includes('headers:ownerId===undefined?undefined:{"X-Owner-Control-Actor":String(ownerId)}'));
});
test("owner contact/consent confirmation and settings remain visible and not repurposed",()=>{
 assert.match(workspace,/type="checkbox" checked=\{attested\}/);assert.match(workspace,/attested:true/);
 assert.match(workspace,/Отзыв, маркетинг, передача партнёру: отдельное согласие не подтверждено/);
 assert.match(workspace,/Не отправляет сообщения, не звонит и не меняет статус заявки/);
 assert.match(page,/OwnerControlInstall/);assert.match(page,/OwnerInbox/);
 assert.doesNotMatch(additions,/pointer-events\s*:\s*none|opacity\s*:\s*0/);
});
