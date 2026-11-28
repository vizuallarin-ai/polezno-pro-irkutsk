# City media coverage for Phase B.1

The manifest is the attribution and provenance source of truth. It lists each Wikimedia Commons source page, author, verified license, optimized asset hash, technical adaptation, and intended excursion cover. Payload captions and visible license credits contain the human-readable title, creator, and license only. These are editorial city photographs; cover assignments do not claim that a photographer documented a specific tour.

## Coverage

- Home hero and passport preview hero: Angara embankment.
- Excursion covers: nine distinct city photographs, mapped one-to-one in `manifest.json`.
- Author portrait: remains in the author section and is not used as a city image.
- Passport routes, Places, and linked stories: the preview renders the image and alt text from the related CMS document when one is assigned. In the current disposable preview DB there are no Place or Route documents. No coordinates or substitute place records were invented.
- Articles and existing public photo pages: use their own CMS media when present. The preview story uses the article's own image if set and routes drafts to their authenticated CMS record instead of a nonexistent public URL.

## Rights and processing

The nine manifest entries retain the original source page, creator, license text/link, and SHA-256. The six added Commons images were fetched from the Commons API only after checking the returned license metadata, then resized to at most 1920x1280 and encoded as WebP quality 83. CC BY, CC BY-SA, and public-domain entries remain explicitly distinguished; no license is inferred from a filename.

Run `node scripts/prepare-passport-city-media.mjs` to reverify source metadata and reproduce the optimized derivatives. The script updates the manifest hashes and is safe to rerun.
