import { test } from "node:test";
import assert from "node:assert/strict";
import { publishedPassportMedia, type PassportMedia } from "../lib/passport-media";
test("only complete published HTTPS media is exposed and private imagery is removed", () => {
  const valid: PassportMedia = { outlet: "СМИ", title: "Материал", type: "article", status: "published", url: "https://example.com/", image: {url:"/private.jpg",visibility:"private"} };
  const rows = [valid, {...valid,status:"draft" as const}, {...valid,title:""}, {...valid,url:"javascript:alert(1)"}];
  assert.equal(publishedPassportMedia(false,rows).length,0);
  assert.equal(publishedPassportMedia(true,rows).length,1);
  assert.equal(publishedPassportMedia(true,rows)[0].image,null);
});