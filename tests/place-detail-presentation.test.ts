import { strict as assert } from "node:assert";
import test from "node:test";
import { groupPlaceRelatedLinks, articleRelatedPresentation, type PlaceRelatedLink } from "../lib/place-detail-presentation";

test("group only actual supplied links, retain first distinct destination and skip primary route", () => {
  const links: PlaceRelatedLink[] = [
    {group:"history", kind:"Читать историю", title:"Улица Карла Маркса", href:"/explore/street"},
    {group:"visit", kind:"Маршрут", title:"Прогулка", href:"/map/route"},
    {group:"visit", kind:"Экскурсия", title:"Экскурсия", href:"/excursions/tour"},
    {group:"more", kind:"Паспорт", title:"Взрослый", href:"/passport?version=adult#route"},
    {group:"more", kind:"Паспорт", title:"Детский", href:"/passport?version=child#route"},
    {group:"more", kind:"Повтор", title:"Другой заголовок", href:"/explore/street"},
  ];
  const result = groupPlaceRelatedLinks(links, "/map/route");
  assert.deepEqual(result.history, [links[0]]);
  assert.deepEqual(result.visit, [links[2]]);
  assert.deepEqual(result.more, [links[3],links[4]]);
  assert.deepEqual(groupPlaceRelatedLinks([]), {history:[],visit:[],more:[]});
});

test("duplicate CTA only disappears when matching actual rendered destination", () => {
  const input = {articleSlug:"street",relatedExcursionSlug:"tour",relatedRouteSlug:"route"};
  const related = ["/map/route","/excursions/tour"];
  assert.deepEqual(articleRelatedPresentation(input,related,true), {
    duplicateHref:"/excursions/tour", standaloneCta:false, showContinueDiscovery:true,
  });
  assert.equal(articleRelatedPresentation(input,["/map/route"],true).standaloneCta,true);
  assert.equal(articleRelatedPresentation({...input,ctaLink:"/map/route"},related,true).duplicateHref,"/map/route");
  assert.equal(articleRelatedPresentation({...input,ctaLink:"/excursions/other"},related,true).standaloneCta,true);
  assert.equal(articleRelatedPresentation({...input,ctaLink:"/excursions/tour?source=other"},related,true).standaloneCta,true);
});
test("contact fallback keeps standalone CTA and deduplicates generic browse link", () => {
  assert.deepEqual(articleRelatedPresentation({articleSlug:"street"},[],true), {
    duplicateHref:undefined, standaloneCta:true, showContinueDiscovery:false,
  });
  assert.equal(articleRelatedPresentation({articleSlug:"street"},[],false).showContinueDiscovery,true);
});
