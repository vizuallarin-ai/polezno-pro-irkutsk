# City media coverage for Phase B.1

The manifest is the attribution and provenance source of truth. It lists each Wikimedia Commons source page, author, verified license, optimized asset hash, technical adaptation, and intended excursion cover. Payload captions and visible license credits contain the human-readable title, creator, and license only. These are editorial city photographs; cover assignments do not claim that a photographer documented a specific tour.

## Coverage

- Home hero: Lower Embankment, with the riverfront promenade leading toward the historic center. Passport preview continues to use its editor-selected image.
- Excursion covers: nine distinct city photographs, mapped one-to-one in `manifest.json`.
- Art direction: `art-direction.json` records the previous and selected owner media IDs, desktop/mobile object positions, focal points, and editorial rationale.
- Author portrait: remains in the author section and is not used as a city image.
- Passport routes, Places, and linked stories: the preview renders the image and alt text from the related CMS document when one is assigned. In the current disposable preview DB there are no Place or Route documents. No coordinates or substitute place records were invented.
- Articles and existing public photo pages: use their own CMS media when present. The preview story uses the article's own image if set and routes drafts to their authenticated CMS record instead of a nonexistent public URL.

## Rights and processing

The 13 manifest entries retain each source page, creator, license text/link, source-file checksum, optimized derivative checksum, and per-image processing note. New additions were checked against Wikimedia Commons file metadata before download. CC BY-SA derivatives are marked as adaptations and remain available under the same license; no license is inferred from a filename. Only the curated excursion assignments are rendered as covers; images are editorial city context, not claims that a photographer documented an excursion.

Run `node scripts/prepare-passport-city-media.mjs` to reverify source metadata and reproduce the optimized derivatives. The script updates manifest hashes and safely verifies existing derivatives. `scripts/apply-local-city-art-direction.mjs` applies the mapping only to a named loopback Phase B.1 disposable database; it requires `--rehearsal`, the matching `--expected-database`, and an additional `--apply` to write.
