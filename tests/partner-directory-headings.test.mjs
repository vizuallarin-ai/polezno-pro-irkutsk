import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("partner directory cards sit under its h1 while Passport section cards sit under h2", () => {
  const directory = read("app/(partner-detail)/passport/partners/page.tsx");
  const passport = read("components/passport/passport-experience.tsx");
  const partnerCard = read("components/passport/passport-partner-card.tsx");
  const editorialCard = read("components/visual/editorial-card.tsx");

  assert.match(directory, /<h1\b[^>]*>[^<]+<\/h1>[\s\S]*?<PassportPartnerCard\b[^>]*headingLevel=\{2\}/u);
  assert.match(passport, /<section\s+id="partners"[\s\S]*?<h2\b[^>]*>[\s\S]*?<\/h2>[\s\S]*?<PassportPartnerCard\s+partner=\{partner\}\s+key=\{partner\.id\}\s+preview=\{preview\}\s*\/\s*>/u);
  assert.match(partnerCard, /function PassportPartnerCard\(\{[^}]*headingLevel\s*=\s*3/u);
  assert.match(partnerCard, /<EditorialCard\s+kind="partner"\s+headingLevel=\{headingLevel\}/u);
  assert.match(editorialCard, /const Heading=headingLevel===2\?"h2":"h3"/u);
  assert.match(editorialCard, /<Heading\b[^>]*>\{title\}<\/Heading>/u);
});
