# Phase B.1 — закрытый предпросмотр паспорта

- Основа: Phase A `e0975f7fdf8202893b121f1268eaabba2ceac16e`; production в рамках B.1 не изменялся.
- Публичный `/passport` остаётся заглушкой. `/passport-preview` доступен только после серверной проверки Payload staff; API паспортных данных закрыты для анонимов.
- В интерфейсе есть явно обозначенные демонстрационные организации. Реальных партнёров и порядок маршрута не подтверждали; демонстрационные записи не импортируются в production.
- Новые поля и коллекции требуют миграции; локальная процедура описана в [инструкции](../docs/PASSPORT_DISPOSABLE_MIGRATION.md). Она намеренно не предназначена для production.
- Как открыть локальный интерфейс: [предпросмотр](../docs/PASSPORT_PREVIEW.md). Настоящие фотографии и тестовая база в Git не хранятся.
- Владелец может читать Places для полей связей; create/update/delete Places остаются developer-only. Для финальной приёмки в disposable DB временно созданы явно синтетические Place и Route, назначены на взрослую страницу вместе с существующим городским фото, проверены через Owner Payload API, CMS edit screen и private preview, затем удалены. Исходные связи adult Passport page восстановлены и сверены.
- Immutable production releases не возвращать. Phase B.2 и публичную публикацию паспорта не начинать без отдельного задания.

## Дополнение B.1 — городские фото и права

- Удалена семантическая подмена: portrait category нельзя выбрать как домашний/паспортный city hero. Портрет автора остаётся в authorPhoto и её блоках.
- City imagery expanded to nine distinct Commons photos; source, creator, license, and SHA-256 are in `docs/owner-content/licensed-city-media/manifest.json`. Six derivatives are reproducible through `scripts/prepare-passport-city-media.mjs`; coverage notes are in the adjacent README.
- Owner CMS can read Places for relationship selection but cannot mutate Places. The disposable database started without Place/Route records; final acceptance used and then removed explicitly synthetic fixtures. No public or production records were created.
- Private preview and contact flows were checked with headless Playwright. Full-page evidence is saved outside the repository at `D:\AI_WORKSPACE\Projects\phase-b1-acceptance`; local app runs at `http://localhost:3334` in production mode. Preview requires local owner credentials held in the running process and not committed.
- Latest checks: `npm run typecheck`, `npm run lint` (0 errors; 15 existing warnings), `npm run build` (69 pages), owner CMS read/mutation access E2E, and Passport preview E2E at 320/390/768/1440. Production was not touched.

## Финальная техническая приёмка B.1 — 2026-11-28

- Owner CMS relationship flow PASS: synthetic Place, draft Route, and existing city photo were saved to Passport through authenticated Owner API; relationship selections appeared in Payload Admin and the selected place/route/photo rendered in `/passport-preview`.
- CRM purchase flow PASS: disposable form submission persisted child Passport title, source block, and purchase context exactly once.
- CRM partnership flow exposed a schema mismatch: `enum_leads_task_type` lacked the existing form value `partner_program`. Added the forward-only additive migration `20261128_110000_phase_b_partner_program_enum`; it was applied with a migration ledger row and rerun idempotently on the disposable DB. Partner inquiry then persisted task type, source title, and source block.
- Both synthetic leads, the Place/Route fixtures, and the temporary settings/version rows were removed; original Passport relationships and notification setting were restored and verified. No outbound notification credentials were configured; notifications were also disabled during submissions.
- Production was not accessed or modified. The temporary localhost preview process and test harnesses were stopped/removed. Current code checks: `npm run typecheck` PASS; ESLint on the changed migration files PASS.
