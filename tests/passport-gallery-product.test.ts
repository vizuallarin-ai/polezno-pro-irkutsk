import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {passportGallery,passportProductGallery,passportAssetAspectRatio,type GalleryAsset} from "../lib/passport-gallery";

const asset=(url:string,width:number,height:number,caption:string):GalleryAsset=>({url,width,height,caption,alt:caption,fit:"contain",x:50,y:50,zoom:1});
test("exact product hero identity appears only once; remaining images/order and metadata unchanged",()=>{
 const cover=asset("/media/cover.png",1701,957,"Original cover"),inside=asset("/media/inside.png",1701,955,"Original inside"),stamps=asset("/media/stamps.png",1698,955,"Original caveat preserved");
 const data=[cover,inside,stamps];const before=JSON.stringify(data);const result=passportProductGallery(data);
 assert.equal(result.hero,cover);assert.deepEqual(result.gallery,[inside,stamps]);assert.equal(result.gallery[0],inside);assert.equal(result.gallery[1],stamps);assert.equal(JSON.stringify(data),before);
 assert.deepEqual(passportProductGallery([cover,inside,{...cover},stamps]).gallery,[inside,stamps]);
 assert.deepEqual(passportProductGallery([cover]).gallery,[]);
 assert.deepEqual(passportProductGallery(undefined),{hero:undefined,gallery:[]});
 const sameNameDifferentURL={...cover,url:"/other/cover.png"};assert.deepEqual(passportProductGallery([cover,sameNameDifferentURL]).gallery,[sameNameDifferentURL]);
});
test("source ratios are exact; invalid dimensions retain noncropping known fallback",()=>{
 assert.equal(passportAssetAspectRatio({width:1701,height:957}),"1701 / 957");
 assert.equal(passportAssetAspectRatio({width:1701,height:955}),"1701 / 955");
 assert.equal(passportAssetAspectRatio({width:1698,height:955}),"1698 / 955");
 for(const invalid of [undefined,{}, {width:0,height:1},{width:1,height:NaN},{width:Infinity,height:100}])assert.equal(passportAssetAspectRatio(invalid),"16 / 9");
});
test("public source projection preserves native media geometry and existing editorial metadata",()=>{
 const entries=[{image:{url:"/media/a.png",mimeType:"image/png",visibility:"public",width:1701,height:957,alt:"A"},caption:"Original",fit:"cover",x:35,y:65,zoom:1.5}];
 const original=JSON.stringify(entries),items=passportGallery(entries);assert.equal(JSON.stringify(entries),original);
 assert.deepEqual(items,[{width:1701,height:957,url:"/media/a.png",alt:"A",caption:"Original",fit:"cover",x:35,y:65,zoom:1.5}]);
});
test("only actual product hero/remaining adult gallery use native ratio and contain; city and child fallback preserved",()=>{
 const read=(p:string)=>readFileSync(new URL(p,import.meta.url),"utf8");
 const view=read("../components/passport/passport-experience.tsx"),gallery=read("../components/passport/passport-gallery.tsx"),css=read("../components/passport/passport-actions.module.css");
 assert(view.includes("passportProductGallery(formattedData.adult.gallery)"));
 assert(view.includes("data-passport-product-hero={productHero"));
 assert(view.includes("aspectRatio:passportAssetAspectRatio(productHero)"));
 assert(view.includes('<PassportGallery items={[productHero]} naturalProductFrames heroOnly/>'));
 assert(view.includes('className="object-cover"/> : null}'));
 assert(view.includes("(!productHero||adultGallery.length>0)&&<PassportGallery items={adultGallery} naturalProductFrames={Boolean(productHero)}/>"));
 assert(view.includes('version==="child"?'));
 assert(gallery.includes('naturalProductFrames?{aspectRatio:passportAssetAspectRatio(active)}:undefined'));
 assert(gallery.includes('naturalProductFrames?{objectFit:"contain",objectPosition:"center"}'));
 assert(gallery.includes('objectFit:active.fit'));
 assert(gallery.includes("data-passport-cover-opener"));assert(gallery.includes('if(heroOnly)return <>'));assert(gallery.includes('!heroOnly&&controls(true)'));
 assert(gallery.includes("dialog.current?.showModal()"));assert(gallery.includes("onTouchStart={begin}"));assert(gallery.includes("opener.current?.focus()"));
 assert(css.includes(".passport-hero-image[data-passport-product-hero]"));assert(css.includes("border-width: 0;"));assert(css.includes("passport-product-hero-opener:focus-visible"));
});
