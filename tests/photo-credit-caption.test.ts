import assert from "node:assert/strict";
import test from "node:test";
import {withoutDuplicatePhotoByline} from "../lib/photo-credit-caption.ts";
test("only exact duplicate author credits are removed",()=>{
 assert.equal(withoutDuplicatePhotoByline("Фото: Анна Самойлова","Анна Самойлова"),undefined);
 assert.equal(withoutDuplicatePhotoByline("  АННА   САМОЙЛОВА ","Фото: Анна Самойлова"),undefined);
 assert.equal(withoutDuplicatePhotoByline("Фото: Анна Самойлова, CC BY 4.0","Анна Самойлова"),"Фото: Анна Самойлова, CC BY 4.0");
 assert.equal(withoutDuplicatePhotoByline("Архитектурная деталь","Анна Самойлова"),"Архитектурная деталь");
 assert.equal(withoutDuplicatePhotoByline("Фото: Анна Самойлова",undefined),"Фото: Анна Самойлова");
});
