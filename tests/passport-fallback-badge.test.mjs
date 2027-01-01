import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const view=read("components/passport/passport-experience.tsx"),css=read("components/passport/passport-actions.module.css");
test("single fallback badge is separate from constrained art and never in product hero",()=>{
 assert.equal((view.match(/data-passport-fallback-badge/g)||[]).length,1);
 assert.match(view, /productHero \? <div data-passport-product-hero=\{productHero \? "" : undefined\}[\s\S]*?<PassportGallery items=\{\[productHero\]\} naturalProductFrames heroOnly\/>[\s\S]*?<\/div> : <div className=\{styles.fallbackHeroFrame\} data-passport-fallback-frame>/);
 assert.match(view, /className="passport-hero-image relative overflow-hidden bg-muted aspect-\[4\/3\] sm:aspect-\[5\/4\] lg:aspect-\[5\/4\]"[\s\S]*?<\/div>\s*<span data-passport-fallback-badge/);
});
test("actual frame capacity chooses flow caption without changing photo aspect or type",()=>{
 assert.match(css,/\.fallbackHeroFrame\s*\{[^}]*min-width: 0;[^}]*width: 100%;[^}]*container: passport-fallback \/ inline-size;/);
 assert.match(css,/\.fallbackHeroBadge\s*\{[^}]*position: absolute;[^}]*inset-inline-start: \.75rem;[^}]*inset-block-start: \.75rem;/);
 assert.match(css,/@container passport-fallback \(width < 12rem\)\s*\{\s*\.fallbackHeroBadge\s*\{[^}]*position: static;[^}]*display: block;[^}]*max-inline-size: 100%;/);
 const badge=css.match(/\.fallbackHeroBadge\s*\{[^}]*\}/g);assert.equal(badge.length,2);assert(badge.every(s=>!/(font-size|overflow:\s*hidden|display:\s*none|max-height|line-clamp)/.test(s)));
});
