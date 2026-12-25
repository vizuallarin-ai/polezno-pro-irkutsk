import test from "node:test";
import assert from "node:assert/strict";
import { passportGallery } from "../lib/passport-gallery";
import { passportPress, latestPress, publishedPassportMedia, pressPublicationDate, type PassportMedia } from "../lib/passport-media";
const image={url:"/api/media/file/synthetic.png",alt:"Synthetic fixture",mimeType:"image/png",visibility:"public",filename:"secret",sourceReference:"private source"};
test("gallery is ordered, bounded, public-only, image-only and defaults to original contain",()=>{
 const rows=[{image,caption:"Example"},{image:{...image,visibility:"private"}},{image:{...image,mimeType:"application/pdf"}},{image,fit:"cover",x:999,y:-1,zoom:4}];
 const out=passportGallery(rows);
 assert.equal(out.length,2);assert.deepEqual(out[0],{url:image.url,alt:image.alt,caption:"Example",fit:"contain",x:50,y:50,zoom:1});
 assert.deepEqual([out[1].fit,out[1].x,out[1].y,out[1].zoom],["cover",100,0,2]);
 assert.equal(passportGallery(rows,true).length,3);
 assert.equal(passportGallery(Array.from({length:15},()=>({image}))).length,12);
 assert(!JSON.stringify(out).includes("secret"));
});
test("press projection denies draft/private, topics separate, home newest and legacy remains general",()=>{
 const base:PassportMedia={outlet:"Synthetic",title:"Story",url:"https://example.com/",status:"published",type:"article",image};
 const rows=publishedPassportMedia(true,[base,{...base,title:"Passport",topic:"passport",publishedAt:"2026-12-24",sourceMark:{...image,visibility:"private"}},{...base,title:"Project",topic:"project",publishedAt:"2026-12-25"},{...base,status:"draft",title:"Secret draft"}]);
 assert.equal(rows.length,3);assert.deepEqual(passportPress(rows).map(x=>x.title),["Passport"]);
 assert.deepEqual(latestPress(rows,2).map(x=>x.title),["Project","Passport"]);
 assert.equal(rows[1].sourceMark,null);assert(!JSON.stringify(rows).includes("secret"));assert.equal(publishedPassportMedia(false,rows).length,0);
});

test("local publication day stays correct for native dayOnly timezone storage",()=>{assert.match(pressPublicationDate("2026-12-20T16:00:00Z")!,/^21/);assert.match(pressPublicationDate("2026-12-23T16:00:00Z")!,/^24/);assert.equal(pressPublicationDate("bad"),null)});
