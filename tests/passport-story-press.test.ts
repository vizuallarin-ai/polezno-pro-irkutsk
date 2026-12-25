import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import { passportGallery } from "../lib/passport-gallery";
import { compactPassportPlaces } from "../lib/passport-edition-places";
import { passportPress, latestPress, publishedPassportMedia, pressPublicationDate, isWidePressSourceMark, type PassportMedia } from "../lib/passport-media";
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
test("owner press attachments are attributed only to the verified Agency MAX source",()=>{
 const data=JSON.parse(readFileSync(new URL("../docs/owner-content/passport-story-press-input.json",import.meta.url),"utf8"));
 const yandex=data.press.find((x:{url:string})=>x.url.includes("travel.yandex.ru"));
 const agency=data.press.find((x:{url:string})=>x.url==="https://max.ru/id3808212643_gos/AaKm9QjtMdk");
 assert.equal(yandex.photoLibraryFileId,undefined);assert.equal(yandex.sourceMarkLibraryFileId,undefined);
 assert.equal(agency.photoLibraryFileId,"libfile_87d1ff3c288881918e3aa2b30cac1938");
 assert.equal(agency.secondaryPhotoLibraryFileId,"libfile_028bea5ce68081918457769461a8f479");
 assert.equal(agency.sourceMarkLibraryFileId,"libfile_1a91c4eadd18819185446db520af1f31");
 assert.match(agency.secondaryPhotoPlacement,/retained privately/);
});
test("supplied source marks match only the exact native articles",()=>{
 const d=JSON.parse(readFileSync(new URL("../docs/owner-content/passport-press-source-marks.json",import.meta.url),"utf8"));
 assert.equal(d.marks.length,2);assert.equal(d.marks[0].filename,"ircity_logo.png");assert.equal(d.marks[0].articleUrl,"https://ircity.ru/text/gorod/2026/12/21/76846604/");
 assert.equal(d.marks[1].filename,"yandex.jpg");assert.equal(d.marks[1].articleUrl,"https://travel.yandex.ru/journal/pasport-puteshestvennika-poyavilsya-v-irkutske-marshruty-ot-mestnyh-gidov-i-unikalnye-shtampy/");
 for(const mark of d.marks)assert.match(mark.sha256,/^[a-f0-9]{64}$/);
 assert.equal(new Set(d.marks.map((x:{ownerMediaId:string})=>x.ownerMediaId)).size,2);
});

test("compact adult edition places preserve selected public href and edition-only plain text",()=>{
 const places=[
  {id:"1",slug:"selected-place",title:"Selected",address:"Address 1",publicHref:"/places/selected-place"},
  {id:"2",slug:"edition-only",title:"Edition only",address:"Address 2"},
  {id:"3",slug:"forged",title:"Name",publicHref:"https://external.invalid/private"},
  {id:"4",slug:"mismatch",title:"Mismatch",publicHref:"/places/other"},
  {id:"2",slug:"edition-only",title:"Duplicate"},
  {id:"5",slug:"../invalid",title:"Invalid"},
  {id:"6",slug:"empty",title:" "},
 ];
 const projected=compactPassportPlaces(places,"adult");
 assert.deepEqual(projected.map(p=>[p.id,p.title,p.address,p.href]),[
  ["1","Selected","Address 1","/places/selected-place"], ["2","Edition only","Address 2",undefined],
  ["3","Name","",undefined],["4","Mismatch","",undefined],
 ]);
 assert(compactPassportPlaces(places,"adult",true).every(p=>!p.href));
 assert.deepEqual(compactPassportPlaces(places,"child"),[]);
 assert.deepEqual(compactPassportPlaces(undefined,"adult"),[]);
});

test("source mark framing distinguishes wide supplied originals from square/emblem/unknown",()=>{
 assert(isWidePressSourceMark({width:600,height:300}));
 assert(isWidePressSourceMark({width:525,height:350}));
 assert(!isWidePressSourceMark({width:48,height:48}));
 assert(!isWidePressSourceMark({width:300,height:600}));
 assert(!isWidePressSourceMark({width:-1,height:0}));
 assert(!isWidePressSourceMark({width:undefined,height:null}));
 assert(!isWidePressSourceMark(null));
});