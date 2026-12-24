# DEV13 — native association audit / B1

Audited source: `c4c69fbaa15c0cd534ea155a9163f5e842dbb614` (16 migration markers). No production data was read. Deliverables: typed diagnostic inventory in `lib/admin/city-association-contract.ts`, Payload-config parity tests, and reproducible synthetic browser/REST privacy diagnostics. This is not a second graph, new schema, authorization resolver, DEV14 related-content implementation, or DEV15 collection implementation.

## Native topology

89 exact native relationship/upload paths (52 relationships, 37 uploads), 16 editorial collections and 2 globals. The typed inventory is authoritative for audited paths, not for whether a target is publicly visible. Identity is current city scope + collection + positive integer Payload ID; equal numbers in different collections are not equal. Embedded routePoints and map markers are not Place entities. Route point fallback `point-${i}` in `lib/payload-route-adapter.ts` is presentation-only, not a persistent stop key. Events have textual venue/address and explicit route/excursion references, but no Place key. Partners have coordinates/address/category and edition flags, not Place keys. Guides.routes and Route/Excursion.guide are independent editorial references; conflicts must be reviewed rather than silently written both ways. Product singular legacy links coexist with plural links: deduplicate by typed target, do not delete legacy data. Paired photos are a comparison relationship; shared media is not a legal right or a physical-place identity. SiteSettings home/guest/local/team/learn/baikal/club selections and Passport adult/child editions have distinct meanings.

`lib/search/catalog.ts` already builds kind:id closure and checks target existence, with explicit edges and a secondary shared-public-media suggestion. `lib/search/load.ts` uses staged bounded reads, published filters, explicit public media hydration (`lib/search/media.ts`) and limited/failed status. `overrideAccess:true` for staff-only Passport/Place selection is intentional only if the resulting public DTO is explicitly projected. Reuse these contracts rather than introduce new entity storage.

## Visibility / public readiness

* Places have no publication status and use the explicit owner's SiteSettings.homeContent.sections.places selection (`lib/discovery.ts`), not all native Places. The public detail and metadata use that selection, and `lib/traveler/catalog.ts` uses the same eligibility. Passport edition cards may independently display a curated Place without a standalone detail link; `app/(site)/passport/page.tsx` adds publicHref only for selected publicPlaces. This distinction is correct.
* Guest `/my` uses localStorage v1 kind+ID strings; no private data leaves the browser. `lib/traveler/catalog.ts` has a bounded 500-item real catalogue and explicit unavailable response, not demo data. Guest route and place identity must not be mixed with map markers.
* Routes use `isReadyRouteDoc` and public status/cover readiness; map may exclude unavailable geometry and currently catches errors to an empty list. Do not present errors as zero places/routes. The adapter's default 90-minute duration and fallback geometry are not verified editorial facts. Points are selected by their published flag.
* Calendar uses actual interval overlap and Irkutsk timezone (`lib/events/calendar-server.ts`, `calendar.ts`) and ready/limited/unavailable states. Older `upcomingEventsWhere` relies on editable isPast; `eventsAtPlace` name matching and discovery shared cover/title/coordinates are suggestions, not canonical Place relations. Do not use them to fabricate route links or venue identity.
* Articles need both status and _status published and readiness; Photos need publication, moderation, permission and usable media/credit; DEV11 is a diagnostic, not new publication blocker. Guides/makers require readiness and active placement; products require stock/readiness, AR published status. Passport requires project/adult/child published and partner/category status; nested published relations still require target public-readiness parity, not raw ACL alone.
* CityContext is a roadmap concept only. Private FactEvidence city_id is currently fixed Irkutsk, not a cross-city authorization boundary. No city schema change or duplicate graph is justified here.

## P1 confirmed synthetic privacy mismatch

Exact isolated baseline build + official 16-stage readonly schema verification passed. Browser/REST harness ran on synthetic DB only, no application data copied except migration ledger. `Artifacts/admin-evolution/B1/DEV13/privacy-baseline-proof.log` records:

| Scenario | Baseline |
| --- | --- |
| Private media marker in selected Place HTML/RSC | present |
| Private media marker in home HTML/RSC | present |
| Private media marker in Passport | absent |
| Raw local sourceReference in Passport HTML/RSC | present |
| Raw local sourceReference in anonymous Media REST | present |
| Private Media direct REST | denied |
| Legitimate selected Place public image / Passport HTTPS credit | present |
| Homepage public image fallback after private first photo | absent |
| Edition-only card title / no standalone href / guest parity | pass |

`lib/discovery.publicPlaces` gets depth-one hydrated Place objects with Local API bypass, then `app/(site)/places/[slug]/page.tsx` and `lib/home-places.ts` check relative URL but not Media visibility. `lib/passport-public-data.ts` correctly rejects private Media images, but copies raw `sourceReference` to client PassportData even though the rendered credit link sanitizes its URL. Native anonymous Media REST also exposes the raw source field. This synthetic defect is not evidence that production records contain or exposed private data. Minimal separate runtime correction: reuse public media visibility/projection, choose first valid public image, enforce safe public HTTPS credits on serialized data and native anonymous Media fields; retain native staff source access and valid public credits. No broadened schema or production action.

Edition-only standalone request produced Next streaming 200 with NEXT_HTTP_ERROR_FALLBACK;404 and noindex, no detail title. This is a soft-404 HTTP status nuance separate from canonical eligibility; do not remove the intentionally published edition card. Guest catalogue contained selected Place only. Scripts require exact disposable DB identity and expected commit; `DEV13_ASSERT_SAFE=1` enables strict regression mode.

## Independent production verification (25.12.2026)

Root performed one read-only public Media API query scoped to public records and counted classifications, without outputting values: 36/36 public media documents exposed sourceReference; 14 path-like values, 14 HTTPS-like, 8 other. No evidence of private media file access, credentials, or exploitation. This confirms service metadata exposure in existing production 6680fbc, not a claim that the synthetic private-photo case is present in production. Prepare an isolated minimal hotfix against exact production SHA, preserve legitimate public media/credits and staff access, and request approval before publishing.

## Next implementation slices (not delivered by DEV13)

G1 «Город сегодня»: use existing authoritative calendar interval + Irkutsk day, real published data, explicit Event→Route/Excursion refs with canonical public target readiness, no inferred booking availability, prices or events; visibly distinguish limited/unavailable. No accounts/push or new graph needed. G2: one actual editor-verified Route and native embedded points with stable persisted stop IDs; explicit duration/time/distance/geometry provenance, no default 90 or inferred Place relation. DEV14: typed direct links plus optional separately labelled suggestions, existing public search closure and destination authorization. DEV15: reuse native curated selectors; do not invent collections. Fix P1 projection parity before broader public graph exposure.