import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { reviewedOwnerPhotoInfoId, usesReviewedOwnerInfoOnly } from "../lib/reviewed-owner-photo-info";
import { photoDocToPublicPhoto, type PhotoDoc } from "../lib/photo-adapter";
import { PhotoCredit } from "../components/visual/photo-credit";
import { hasReviewedOwnerPhotoCredits } from "../lib/owner-photo-acceptance.mjs";

const manifest = JSON.parse(readFileSync(new URL("../docs/owner-content/owner-requirements-20261213/photo-selection.json", import.meta.url), "utf8")) as {
  assets: { id: string; filename: string; source: string }[];
  sources: Record<string, { photographer: string; sourceName: string }>;
};
function photo(asset = manifest.assets[0]) {
  const owner = manifest.sources[asset.source];
  return {
    id: 1, title: "Город", slug: asset.id, status: "published", moderationStatus: "approved" as const,
    category: "modern-irkutsk" as const, photoType: "modern" as const,
    authorName: owner.photographer, sourceName: owner.sourceName,
    permissionConfirmed: true, rightsType: "user_permission" as const,
    image: {ownerMediaId: asset.id, filename: asset.filename, url: `/api/media/file/${asset.filename}`, visibility: "public"},
  } satisfies PhotoDoc;
}
const render = (props: Parameters<typeof PhotoCredit>[0]) => renderToStaticMarkup(createElement(PhotoCredit, props));

test("all and only the thirteen confirmed manifest identities are eligible for icon overlay", () => {
  assert.equal(manifest.assets.length, 13);
  for (const asset of manifest.assets) {
    const doc = photo(asset);
    assert.equal(reviewedOwnerPhotoInfoId(doc), asset.id);
    assert.equal(photoDocToPublicPhoto(doc).reviewedOwnerPhotoId, asset.id);
    assert.equal(usesReviewedOwnerInfoOnly({assetId: asset.id, imageSrc: doc.image.url}, {author: doc.authorName, sourceLabel: doc.sourceName}), true);
  }
});

test("revoked, private, licensed, unknown or substituted assets never grant icon mode", () => {
  const p = photo();
  const variants = [
    {...p,slug:"unknown"}, {...p,permissionConfirmed:false}, {...p,permissionConfirmed:undefined}, {...p,status:"draft"}, {...p,moderationStatus:"pending"},
    {...p,rightsType:"licensed"}, {...p,licenseText:"CC BY 4.0"}, {...p,authorName:"Другой автор"}, {...p,sourceName:"Другой источник"},
    {...p,image:1}, {...p,image:{...p.image,visibility:"private"}}, {...p,image:{...p.image,ownerMediaId:"another"}},
    {...p,image:{...p.image,filename:"different.webp"}}, {...p,image:{...p.image,url:"https://example.com/"+p.image.filename}},
  ];
  for (const variant of variants) assert.equal(reviewedOwnerPhotoInfoId(variant), undefined);
});

test("grant remains bound to exact displayed local variants, source, author and no license", () => {
  const p = photo();
  const props = {author: p.authorName, sourceLabel: p.sourceName};
  const src = p.image.filename.replace(/\.webp$/, "-800x600.webp");
  assert.ok(usesReviewedOwnerInfoOnly({assetId:p.slug,imageSrc:`/media/${src}`}, props));
  for (const imageSrc of ["/media/other.webp", `/other/${p.image.filename}`, `https://example.com/media/${p.image.filename}`, `/media/${p.image.filename}?other`]) {
    assert.equal(usesReviewedOwnerInfoOnly({assetId:p.slug,imageSrc}, props), false);
  }
  assert.equal(usesReviewedOwnerInfoOnly(undefined, props), false);
  assert.equal(usesReviewedOwnerInfoOnly({assetId:p.slug,imageSrc:p.image.url}, {...props,licenseUrl:"https://example.com/terms"}), false);
});

test("approved overlay retains full author inside modal; linked and nonapproved author remain visible", () => {
  const doc = photo();
  const owner = { irkutsk: { photographer: doc.authorName } };
  const props = {author:doc.authorName,sourceLabel:doc.sourceName,reviewedOwnerPhoto:{assetId:doc.slug,imageSrc:doc.image.url}};
  const approvedHtml = render(props);
  assert.match(approvedHtml, /data-reviewed-owner-photo-info="owner-req-city-angara-bridge"/);
  assert.match(approvedHtml, /<dialog[^>]*>[\s\S]*?<dt>Автор<\/dt><dd>Илья Киселёв<\/dd>/);
  // Original gallery release acceptance remains strict and does NOT count a closed modal.
  assert.equal(hasReviewedOwnerPhotoCredits(approvedHtml,owner), false);
  for (const fallback of [{...props, linked:true}, {...props, reviewedOwnerPhoto:undefined}, {...props,license:"CC BY 4.0"}]) {
    assert.ok(hasReviewedOwnerPhotoCredits(render(fallback),owner));
  }
  assert.doesNotMatch(render({...props, linked:true}), /<button|<dialog/);
});
