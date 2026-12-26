# A26.3 - Author route text restoration: LOCAL candidate only
Vlad approved 26.12.2026 13:44 (Sentinel_02f4cfa7ff408191aa33b8e97c45e116): preserve original author prose; logistical information and historical notes separately; keep agreed 1930-х date. No live CMS or deployment approved. Base 78b140f3ff71f0f8197d14310f4395e595a862d5.

## Source and exact review
Original: «Улучшения 25.12.26.docx» Library libfile_549c453b8d288191a6625541880744cc. Preserved review artifact Artifacts/Passport-Route-20261225/route-pilot-draft-review.json SHA256 eeff0ea02514d77ef975d637e2829e44142ec07007a476c61a793101b5abc4c3 (originalAuthorText). Native import route-native-draft-20261225.json SHA256 f7010e14b7e39dc78c52770c3ed1940e0d6521ba7c0298d9b97c34e55407bc2a. Both hashes recomputed 26.12, original DOCX not newly retrieved. Restore native route id2 slug sekrety-karla-marksa-chast-1. Existing imported route manifest has no generated row IDs; fresh native snapshot required.
Extract body directly from original: #1/#3 remove exact 3-line photo instruction + unconfirmed stamp promise; #2/#6/#7/#8 remove standalone first address line already in whatToNotice; #8 retain agreed 1930-х sentence; #9 preserve inline address as part of author sentence. Five exact body changes; #1/#4/#8/#9 body already matches under these exclusions. All nine opt-in to author mode after native approval. No new data store or duplicate source field.

Exact replacements from old body (unique occurrence checked; each result strict-equal extracted source):
- #2 «она указала» → «она указал»; «Медведниковой положил начало» → «Медведниковой положило начало».
- #3 «улице предположительно был построен» → «улице был построен»; remove exact suffix of two LF + «Принадлежность сохранившегося дома семье Трубецких окончательно не установлена: музей рассказывает и о других исторических версиях.»
- #5 «По местному рассказу, однажды» → «Однажды».
- #6 first sentence «Здание изначально было построено по заказу купчихи Христины Яковлевны Колыгиной.» → identical sentence ending «Колыгиной..»; same LF.
- #7 «Как думаете, что раньше находилось по этому адресу? Первый иркутский Дворец бракосочетаний!» → «Как думаете, что могло раньше размещаться в том невзрачном одноэтажном помещении?\nПервый иркутский ЗАГС!» with actual LF.

Full SHA256 UTF8 strings (old/proposed):
|Point|Old|Proposed|
|---|---|---|
|1|8427679b25bdece1a1be429c8445842179307d558abb034230d95fd236d57df4|8427679b25bdece1a1be429c8445842179307d558abb034230d95fd236d57df4|
|2|7786b534a29e7514039f83d54d668533e785b28c589fa0680f401e1c200dcd44|43805ccbc2546cf8c643118cb41aee3d322c889defee8c73ff4893f3078f0af3|
|3|49f6c0022843763acb7623ced0e86be5f5497a1521a20b8fe813e4d5390d87c3|9b6c7f6292ca1040ed023d71f5e985be171db11fa8eb8094ec8e95d8daa09ec2|
|4|83c792663ca0350023fed245ae22e1358de4d09f19545bead0c30204fd298083|83c792663ca0350023fed245ae22e1358de4d09f19545bead0c30204fd298083|
|5|aa7c275eb4d63efb11f750cd3f14d90ba3fd44739ad393b129d92af1b4fb12cc|02038908d40db2c5722f4f3385d91a31e1b949d40cfe3505ecff46df47af9807|
|6|3907ef16e321a822242da2480e66d50a3164da193d00203e453e9aeb596bcca6|4d2c259bc7ac4a3d29e9afb7cf541ea9ba98bc57e7cfea07880c1365ab1398f5|
|7|bcd001fbb30df449970e1af1f4f0b9193d3d0c58ad7a13af593014cec6eb9e86|41b6a6f1dfbac53f8771daa2dbb4faf6f33624f6c0d1ef4c1a20a54ed01d1c03|
|8|e571964955269121c085617fb67b731edd9d75ba36e717ceb7178d3fbfe74ff4|e571964955269121c085617fb67b731edd9d75ba36e717ceb7178d3fbfe74ff4|
|9|ce37f2803fd5fabe3fd737b0c488b1d66fb1ae3996de7294217a73ddc2cf4d5b|ce37f2803fd5fabe3fd737b0c488b1d66fb1ae3996de7294217a73ddc2cf4d5b|

## Separate public editorial notes (proposed exact wording, pending source and native review)
- #3: «Датировка особняка и его принадлежность семье Трубецких окончательно не установлены; музей приводит другие исторические версии.» Source https://imd38.ru/expositions/dom-muzey-trubeckih/ .
- #5: «История возникновения прозвища „Снежный“ здесь приведена как местный рассказ; документального подтверждения этой версии в использованных источниках пока нет.» No corroborating link asserted; preserved https://irk-profart.ru/novosti-2 reference supports square name/location, not legend.
- #7: «В официальной истории речь идёт об открытии первого Дворца бракосочетаний в Иркутске в 1965 году; это не утверждение, что до него в городе не работали районные ЗАГСы.» Source https://irkobl.ru/sites/zags/news/15395/ .
These are not author prose; source references preserved from original review, recheck exact supporting scope before actual publication. Never include technical instructions or claim stamps available without evidence.

## Native mode and projected display
Add three fields to native versioned routePoints: descriptionVerbatim boolean default false, editorialNote optional plain textarea, editorialNoteSource optional validated HTTPS. The published body stays description. Mode is opt-in for reviewed author copy; no name/slug guessing. No global formatter change. The adapter formats all existing fields as before but restores byte-exact source body only if strict boolean true. React escaped text, whitespace-pre-wrap only for verbatim, standard whitespace-pre-line otherwise. Editorial note is a separate aside outside the point button with source link. The general punctuation rule applies to portal-owned copy; the user gives narrow exception for author-approved body. Existing editorial roles owner/editor/developer may manage content; anonymous/coordinator cannot write; published-only public projection and point redaction unchanged. A content role is not proof of authorship. Notes are public editorial copy, not internal records.
Additive migration creates nullable columns and false default in both routes_route_points and _routes_v_version_route_points and registers existing release schema markers and ledger. No data backfill. Earlier app ignores fields; down refuses destructive removal. Confirm exact generated Payload 3.94.2 schema and replay dedicated synthetic migration before release. No real DB write performed.

## Native apply gate - future, not approved here
Read-only fresh root-only snapshot depth:0,draft:false unique exact route id2/slug/status=published and nine stable generated row IDs. Match row identity/order/title/lat/lng/published/whatToNotice/image/relations and current content hashes from the preserved manifest and real current snapshot. Refuse drift or unexpected preexisting note/author mode absent reconciliation, extra/deleted or duplicate rows, conflict, or mismatch. Explicit later plan, exact current route updatedAt CAS and snapshot digest, release lock, owner edit pause, same-SHA backup verified. Native Local API full nested array update preserves original row IDs and every unmodified field; only five descriptions, nine mode flags, three separate note/source fields change. Before any live execution prove existing syncRouteGeometryBeforeChange, native versions, freshness hook, revalidation, transaction rollback on fresh isolated synthetic DB; never suppress hooks or raw SQL update. Verify readback all fields including geometry/partner relation/whatToNotice, allowing only proven normal native updatedAt/version behavior. Exact already-applied state is no-op; stale plan forbidden. Runtime/schema with separate release approval precedes content change.
Acceptance: role and unpublished point ACL, current/version row preservation, exact UTF8 original→CMS→DTO→rendered textContent, notes separate; real browser 320/390/768/1440, keyboard accessibility, no geometry/point-order/marker/stamp relation regressions; integrate independently developed stamp branch with exact schema markers, migration order, no broad change. Unit tests in this branch use synthetic records only. Full native/browser/deploy checks remain pending.
