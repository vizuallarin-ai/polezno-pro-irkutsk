import assert from "node:assert/strict";
import {getPayload} from "payload";
import config from "../payload.config.ts";
import {writeFile} from "node:fs/promises";
const db=new URL(process.env.DATABASE_URL);
assert.equal(db.pathname,"/irkportal_phase15_rel20261225183500ca1031");
assert.equal(db.username,"phase15_builder_catalog_ca1031");
assert.equal(db.hostname,"127.0.0.1");
const payload=await getPayload({config});
for(const role of ["admin","editor","developer","coordinator"]) {
  await payload.create({collection:"users",overrideAccess:true,context:{bypassDeleteGuards:true},data:{name:"Catalog "+role,email:"catalog-"+role+"@example.invalid",password:process.env.CATALOG_USER_PASSWORD,role}});
}
const ids={routes:[],excursions:[]};
for(let i=1;i<=4;i++){
 const route=await payload.create({collection:"routes",overrideAccess:true,data:{title:"Речной маршрут "+i,slug:"catalog-route-"+i,description:"Прогулка по набережной с осмотром архитектуры и городской истории.",category:"history",format:"walking",type:"free",status:i===4?"draft":"published",duration:90,routePoints:[{title:"Первая остановка",lat:52.28,lng:104.28,published:true,order:1},{title:"Вторая остановка",lat:52.29,lng:104.29,published:true,order:2}]}});
 ids.routes.push(route.id);
 const tour=await payload.create({collection:"excursions",overrideAccess:true,data:{title:"Прогулка с гидом "+i,slug:"catalog-excursion-"+i,shortDescription:"Пешеходная программа по историческому центру с рассказом о городе.",format:"walking",price:2500,duration:90,status:i===4?"draft":"published",isFeatured:i===2,showInRoutesPage:true}});
 ids.excursions.push(tour.id);
}
await payload.create({collection:"excursions",overrideAccess:true,data:{title:"Программа вне каталога",slug:"catalog-excluded",shortDescription:"Отдельная программа по предварительной записи.",format:"walking",price:2500,duration:90,status:"published",showInRoutesPage:false}});
await writeFile("catalog-fixture-ids.json",JSON.stringify(ids));
console.log("Seeded isolated roles and synthetic catalog records");
await payload.destroy();