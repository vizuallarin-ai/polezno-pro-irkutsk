import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {galleryMoved,gallerySwipe,galleryPanTarget,GALLERY_TAP_SLOP} from "../lib/passport-gallery-interaction";

const origin={x:100,y:100};
test("tap slop is small and swipe remains a separate intentional gesture",()=>{
 assert.equal(GALLERY_TAP_SLOP,8);
 assert.equal(galleryMoved(origin,{x:108,y:100}),false);
 assert.equal(galleryMoved(origin,{x:106,y:106}),true);
 assert.equal(galleryMoved(origin,{x:100,y:130}),true);
 assert.equal(gallerySwipe(origin,{x:55,y:100}),0);
 assert.equal(gallerySwipe(origin,{x:40,y:110}),1);
 assert.equal(gallerySwipe(origin,{x:160,y:110}),-1);
 assert.equal(gallerySwipe(origin,{x:40,y:160}),0);
 assert.equal(gallerySwipe(origin,{x:110,y:180}),0);
});
test("pan follows pointer from starting scroll and clamps both axes to actual enlarged image bounds",()=>{
 assert.deepEqual(galleryPanTarget(origin,{x:120,y:80},{x:70,y:140},{x:300,y:200}),{x:150,y:40});
 assert.deepEqual(galleryPanTarget(origin,{x:120,y:80},{x:800,y:800},{x:300,y:200}),{x:0,y:0});
 assert.deepEqual(galleryPanTarget(origin,{x:120,y:80},{x:-800,y:-800},{x:300,y:200}),{x:300,y:200});
 assert.deepEqual(galleryPanTarget(origin,{x:120,y:80},{x:-800,y:-800},{x:-1,y:0}),{x:0,y:0});
});
test("Passport preview has one whole-image button; gestures suppress accidental open and original icon is only a hint",()=>{
 const s=readFileSync(new URL("../components/passport/passport-gallery.tsx",import.meta.url),"utf8");
 const preview=s.slice(s.indexOf('data-passport-gallery-opener'),s.indexOf('{controls()}'));
 assert.match(preview,/absolute inset-0 w-full/);
 assert.match(preview,/onPointerDown=\{previewStart\}/);
 assert.match(preview,/onClick=\{openFromPreview\}/);
 assert.match(preview,/<Image src=\{active.url\} alt=\{active.alt\}/);
 assert.match(preview,/<span aria-hidden="true" className="pointer-events-none absolute right-2 top-2/);
 assert.doesNotMatch(preview,/<button\b/);
 assert.match(s,/e.detail!==0&&suppressOpen.current/);
 assert.match(s,/galleryMoved\(prior,point\)\)suppressOpen.current=true/);
 assert.match(s,/gallerySwipe\(prior,point\)/);
});
test("zoom levels use real buttons, fitted original aspect and bounded pointer or keyboard pan",()=>{
 const s=readFileSync(new URL("../components/passport/passport-gallery.tsx",import.meta.url),"utf8");
 assert.match(s,/type Zoom=1\|2\|3/);
 assert.match(s,/\(\[1,2,3\] as const\)\.map\(factor=><button type="button"/);
 assert.match(s,/aria-pressed=\{zoom===factor\}/);
 assert.match(s,/data-gallery-zoom=\{zoom\}/);
 assert.match(s,/Tab/);
 assert.match(s,/zoom>1&&e.target===pan.current/);
 assert.match(s,/touch-none cursor-grab/);
 assert.match(s,/galleryPanTarget\(g.origin,g.scroll,pointerPoint\(e\)/);
 assert.match(s,/box\.scrollWidth-box\.clientWidth/);
 assert.match(s,/box\.scrollHeight-box\.clientHeight/);
 assert.match(s,/box\.scrollTo\(target.x,target.y\)/);
 assert.match(s,/pan.current\?\.scrollBy\(\.\.\.offset\)/);
 assert.match(s,/Math\.abs\(box\.scrollWidth-width\*zoom\)<=2&&Math\.abs\(box\.scrollHeight-height\*zoom\)<=2/);
 assert.match(s,/!ready&&\+\+frames<60/);
 assert.match(s,/centerFrame.current=requestAnimationFrame\(center\)/);
 assert.match(s,/cancelAnimationFrame\(centerFrame.current\)/);
 assert.match(s,/cancelCenter\(\);e.preventDefault\(\);box.focus/);
 assert.match(s,/if\(offset\)\{cancelCenter\(\)/);
 assert.match(s,/scrollBehavior:"auto"/);
 assert.match(s,/transitionProperty:"none"/);
 assert.match(s,/aspectRatio:ratio,width:`min\(100%, \$\{ratio\*58\}dvh, \$\{ratio\*800\}px\)`/);
 assert.match(s,/object-contain/);
 assert.match(s,/sizes=\{`\$\{zoom\*100\}vw`\}/);
 assert.match(s,/const useOriginal=!heroOnly&&naturalProductFrames&&/);
 assert.match(s,/viewerOpen&&<Image[^>]*unoptimized=\{useOriginal\}/);
 assert.match(s,/setViewerOpen\(true\)/);
 assert.match(s,/setViewerOpen\(false\)/);
 assert.match(s,/const resetView=\(\)=>\{setZoom\(1\)/);
 assert.match(s,/const choose=\(next:number\)=>\{resetView\(\)/);
 assert.match(s,/const step=\(delta:number\)=>\{resetView\(\)/);
 assert.match(s,/onClose=\{\(\)=>\{resetView\(\)/);
 assert.match(s,/opener.current\?\.focus\(\)/);
});

test("gallery selection dots use their native button value and reset through one event handler",()=>{
 const s=readFileSync(new URL("../components/passport/passport-gallery.tsx",import.meta.url),"utf8");
 assert.match(s,/const choose=\(next:number\)=>\{resetView\(\);setIndex\(next\);\};/u);
 assert.match(s,/const chooseFromControl=\(e:MouseEvent<HTMLButtonElement>\)=>\{const next=Number\(e\.currentTarget\.value\);if\(Number\.isInteger\(next\)&&next>=0&&next<items\.length\)choose\(next\);\};/u);
 assert.match(s,/items\.map\(\(_,i\)=><button type="button"[^>]*aria-current=\{i===selected\?"true":undefined\} value=\{i\} onClick=\{chooseFromControl\}/u);
 assert.doesNotMatch(s,/onClick=\{\(\)=>choose\(i\)\}/u);
});
