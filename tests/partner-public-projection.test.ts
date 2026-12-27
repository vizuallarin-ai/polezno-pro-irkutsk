import test from "node:test";
import assert from "node:assert/strict";
import { projectPublishedPartner, publishedPartnerStamp, partnerCatalogFilter } from "../lib/partner-public-projection";

const mockPartner = {
  id: 8, name: "Synthetic Partner", status: "published", category: {id: 3, name: "Not trusted"},
  description: "Synthetic field", stampConditions: "Synthetic stamp", benefits: "Pending", benefitConditions: "Not yet agreed",
  address: "", stampLocation: "Mobile", adult: false, child: false, logo: {visibility:"private",url:"/private"},
  stampImage: {visibility:"public",url:"/public"}, internal: "do not leak",
};
test("project uses only native published records and public related media", () => {
  assert.equal(projectPublishedPartner({...mockPartner,status:"draft"}, new Map()), null);
  const partner = projectPublishedPartner(mockPartner, new Map([["3","Published category"]]))!;
  assert.equal(partner.categoryName,"Published category");
  assert.equal(partner.logo,"");
  assert.equal(partner.stampImage,"/public");
  assert(!("internal" in partner));
  assert(!JSON.stringify(partner).includes("Not trusted"));
  assert.equal(projectPublishedPartner(mockPartner,new Map())?.categoryId,"");
  assert.equal(publishedPartnerStamp({...mockPartner,stampConditions:" "}),null);
  assert.deepEqual(publishedPartnerStamp(mockPartner), {id:"8",name:"Synthetic Partner",stampConditions:"Synthetic stamp"});
});
test("all default allows unknown editions, explicit filters only include confirmed versions", () => {
  const partner = projectPublishedPartner(mockPartner,new Map([["3","Published category"]]))!;
  assert(partnerCatalogFilter(partner,"all","all",""));
  assert(!partnerCatalogFilter(partner,"adult","all",""));
  assert(!partnerCatalogFilter(partner,"child","all",""));
  assert(partnerCatalogFilter(partner,"all","3","synthetic stamp"));
  assert(partnerCatalogFilter(partner,"all","all","mobile"));
  assert(!partnerCatalogFilter(partner,"all","unknown",""));
});
