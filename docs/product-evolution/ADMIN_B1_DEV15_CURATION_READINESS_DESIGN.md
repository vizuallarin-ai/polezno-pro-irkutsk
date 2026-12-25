# DEV15 partial private curation readiness - design decision

ADMIN_EVOLUTION_SPEC §7.2 proposes a general CuratedCollection with ordered mixed content refs, audience, season/timeWindow, curator, checkedAt and draft/published/retired lifecycle. Section 17 B1 acceptance also requires one useful collection of real published places. Current task is the independent local private readiness slice, not generic collection creation and not the real public pilot.

Native sources already cover several manual editorial choices:
- SiteSettings.homeContent.scenarios guest/local/team/learn, each with existing photo/article/route/excursion refs;
- SiteSettings.homeContent.sections places (standalone Place selection), baikal and club;
- PassportPages project/adult/child with existing ordered routes, places and articles, separate native lifecycle.
Use those actual selectors (DEV13 audited relationship paths), not a new city catalogue. Existing Place records remain canonical. Different native selector arrays have their own order, no invented relative ordering across types.

The private report shows selected IDs in current order, exact typed lookup at depth 0 under native ACL, actual existing public search index membership, and explicit edition-only Place when the published source edition is eligible but standalone Place absent in complete index. Existing catalogue index proves membership only, not public edge rendering or fact checks. Incomplete index does not prove absence; missing or inaccessible target distinguished from unavailable query; sources/selector bounds and errors visible. No real selector writes, no external outreach, no new schema, no public API/catalogue change, no fabricated opening hours, duration, safety, audience, or price. Existing FactEvidence remains the authoritative source of checked facts.

Owner/editor access scoped source settings, developer report read-only, editor excluded from Home global scope, anonymous/coordinator denied. Links to current native edit record only for Owner/Editor where source authorization permits, links to private DEV14 relationship view for known references. All private API no-store/noindex.

Remaining full DEV15: real owner-curated mixed seasonal collection and lifecycle requirements, owner confirmation and actual local content verification, no public expansion until P1 privacy fixes accepted/released. Reuse existing selectors for first pilot where sufficient; avoid introducing generic new persistence unless an approved use case needs mixed ordering, custom lifecycle/audience and seasons beyond present native semantics. Coordinate DEV16 geo/time provenance and DEV09 verified facts; no false ready/public claim.

