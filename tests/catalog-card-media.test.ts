import test from "node:test";
import assert from "node:assert/strict";
import {catalogCardImageUrl,catalogPublicMedia} from "../lib/catalog-card-media";
test("card accepts same-origin known image types and native managed files only",()=>{
 assert.equal(catalogCardImageUrl("/images/article-wooden.svg"),"/images/article-wooden.svg");
 assert.equal(catalogCardImageUrl("/media/cover.webp"),"/api/media/file/cover.webp");
 assert.equal(catalogCardImageUrl("/api/media/file/cover.webp"),"/api/media/file/cover.webp");
 for(const value of ["/media/private.webp?token=secret","/media/../private.webp","//evil.example/media/cover.webp","https://evil.example/media/cover.webp","/private/cover.jpg","/images/../secret.jpg","/images/not-image.pdf","javascript:alert(1)"])assert.equal(catalogCardImageUrl(value),undefined,value);
});
test("public relation requires exact file identity, visibility and image media; no hidden metadata",()=>{
 const doc={id:7,url:"/api/media/file/cover.webp",filename:"cover.webp",visibility:"public",mimeType:"image/webp",width:720,height:1080,alt:"Фасад",caption:"Авторская фотография",sourceReference:"PRIVATE-TOKEN"};
 assert.deepEqual(catalogPublicMedia(doc),{id:7,url:doc.url,width:720,height:1080,alt:"Фасад",caption:"Авторская фотография"});
 for(const raw of [{...doc,visibility:"private"},{...doc,visibility:undefined},{...doc,id:undefined},{...doc,filename:"other.webp"},{...doc,mimeType:"application/pdf"},{...doc,url:"/api/media/file/cover.webp?secret=token",filename:"cover.webp?secret=token"}])assert.equal(catalogPublicMedia(raw),undefined);
 assert.equal(catalogPublicMedia({...doc,width:undefined})?.height,undefined);assert(!JSON.stringify(catalogPublicMedia(doc)).includes("PRIVATE-TOKEN"));
});

test("card framing is projected only for the exact public native cover",()=>{
 const raw={id:7,url:"/api/media/file/cover.webp",filename:"cover.webp",visibility:"public",mimeType:"image/webp",width:720,height:1080};
 const presentation={v:1,mediaId:7,desktop:{fit:"cover",x:20,y:80,zoom:1.75},mobile:{fit:"contain"}};
 assert.deepEqual(catalogPublicMedia(raw,presentation)?.presentation,presentation);
 assert.equal(catalogPublicMedia(raw,{...presentation,mediaId:8})?.presentation,undefined);
 assert.equal(catalogPublicMedia({...raw,visibility:"private"},presentation),undefined);
 assert.equal(catalogPublicMedia({...raw,mimeType:"application/pdf"},presentation),undefined);
});