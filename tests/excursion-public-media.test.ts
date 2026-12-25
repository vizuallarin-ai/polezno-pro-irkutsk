import test from "node:test";
import assert from "node:assert/strict";
import { isReadyExcursionDoc } from "../lib/excursions";

test("a recommendation never exposes a private or unhydrated excursion media relation",()=>{
  const base={slug:"river-tour",title:"Речная прогулка",status:"published",shortDescription:"Городская экскурсия",recommended:true};
  assert(isReadyExcursionDoc(base));
  assert(isReadyExcursionDoc({...base,cover:{visibility:"public",url:"/api/media/file/river.webp"}}));
  assert.equal(isReadyExcursionDoc({...base,cover:{visibility:"private",url:"/api/media/file/private.webp"}}),false);
  assert.equal(isReadyExcursionDoc({...base,cover:42}),false);
  assert.equal(isReadyExcursionDoc({...base,seo:{image:42}}),false);
  assert.equal(isReadyExcursionDoc({...base,status:"draft"}),false);
});
