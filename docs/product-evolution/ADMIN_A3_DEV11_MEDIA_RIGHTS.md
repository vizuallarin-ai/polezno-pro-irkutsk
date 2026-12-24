# ADMIN A3 / DEV-11 — покрытие прав медиа

Scope: read-only report, no schema, no migration, no mutation, no new publish blocker. Existing Photo moderation/publish policy, Today photo-rights metric/its exact filters, DEV07 native preview and Media upload/edit/delete policy remain unchanged.

## Audit of existing sources

- Media stores the file, visibility, alt/caption/crop, ownerMediaId/sourceReference, not a canonical license or permission entity. A filled sourceReference is shown as a boolean only; no raw local source path, URL, file bytes or private upload metadata are projected.
- Photos.image is the exact relation that connects a media file with author/source/license, rightsType and permissionConfirmed. reviewedAt is the existing photo moderation timestamp, not a legal verification date. Default own_photo and permissionConfirmed values are not proof.
- Today photo-rights count is a count of working Photo records needing current fields checked, not unique media files or all use contexts. DEV07 verifies only supported public/crop usages; neither is an exhaustive rights audit.
- Native routes and IDs are reused. Existing staff role and scoped registry are reused (editor excludes SiteSettings, owner/developer include it; no coordinator or anonymous report).

## Coverage and conservative statuses

The report reads only original explicit typed Media upload relations for audited editorial collections and current SiteSettings, plus structured Lexical upload nodes with relationTo=media from registered rich text. It reuses the visible-field registry and a small set of existing native upload paths (Routes audioGuide/pdfGuide, Reviews.photo, SiteSettings heroVideo/heroVideoPoster/defaultSeo.ogImage/founderPhoto/ogImage). Review author/contact/text is not selected. Field paths are tested against actual native configs. Article published and latest working draft snapshots remain distinct. Other working records are included by native status; Places/active Guides and non-active published Makers are explicitly catalog/profile, not claims of rendered publication. SiteSettings configured legacy fields are global, not necessarily visible.

Group by valid stable media ID; unknown/unresolvable relations become separate actionable rows with native parent edit link. Repeated occurrences in one array count, duplicate scans do not multiply them. License evidence comes ONLY from exact Photos.image relation, not another photo, filename, alt, source name, SEO image, heuristic or text. Multiple inconsistent declarations are flagged. Missing file, unconfirmed/unknown type, absent evidence, incomplete moderation/author/source/license/date, private/incomplete public file, and conflicting evidence are actionable. Unrecognized license text requires manual review; no external license lookup or new author claims.

- **Не подтверждено**: no rights evidence or an explicit missing permission/unknown rights, missing/unknown file/reference.
- **Нужно проверить**: incomplete evidence, moderation/date/metadata, conflicting declarations, unavailable evidence/file check, non-photo context (a photo permission does not automatically cover a different use), or configured public file not ready.
- **Готово по данным CMS**: exact linked Photo records contain complete supported recorded evidence, no contradiction, no unresolved non-photo use, file state consistent. NOT a legal conclusion, not proof of consent for every use or expiry date. No automatic change to existing classifications or publication.

Only current direct uploads and structured Lexical uploads are in report scope, not external URL strings/static assets, indirect relations through other records (including Photo cards), hidden/archived records, deleted records, history snapshots other than latest working article draft, actual filesystem existence, or end-to-end rendering of all surfaces. Those are explicitly not inferred. No external downloads/asset processing. List is per unique file or unresolved reference, not a count of legal violations.

## Operational contract

Private GET /api/admin/media-rights (no-store/noindex, 401 anon, 403 coordinator, invalid filter 400); /admin/media-rights server-rendered, same auth guard, native links only. It displays counts, state, source/date (moderation only), exact use list, reasons, pagination and status filters; linked from existing editorial tools. No writes or third-party calls.

Bounded reads with overrideAccess:false and exact current user/depth:0/select only requisite fields. Max 500 working records per scope, 5000 use entries, 20 report rows/page, detail cap with explicit counts. On source failure/truncation report partial, numbers apply only to observed scope; failed media batch/evidence scan cannot claim confirmed. All unavailable → 503/API, explicit unavailable UI without false zero. Complete empty is distinguished. No admin submission PII, raw sourceReference or raw source URL/license text in report DTO. Native CMS remains the only review/edit surface.
