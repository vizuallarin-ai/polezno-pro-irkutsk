# Phase B.1 — закрытый предпросмотр паспорта

- Основа: Phase A `e0975f7fdf8202893b121f1268eaabba2ceac16e`; production в рамках B.1 не изменялся.
- Публичный `/passport` остаётся заглушкой. `/passport-preview` доступен только после серверной проверки Payload staff; API паспортных данных закрыты для анонимов.
- В интерфейсе есть явно обозначенные демонстрационные организации. Реальных партнёров и порядок маршрута не подтверждали; демонстрационные записи не импортируются в production.
- Новые поля и коллекции требуют миграции; локальная процедура описана в [инструкции](../docs/PASSPORT_DISPOSABLE_MIGRATION.md). Она намеренно не предназначена для production.
- Как открыть локальный интерфейс: [предпросмотр](../docs/PASSPORT_PREVIEW.md). Настоящие фотографии и тестовая база в Git не хранятся.
- Владелец может читать существующие Places для полей связей; create/update/delete остаются developer-only. Disposable preview DB сейчас содержит 0 Places и 0 Routes, поэтому фактическое сохранение связи проверить нельзя без существующей записи. Не создавать фиктивные Places/координаты для QA.
- Immutable production releases не возвращать. Phase B.2 и публичную публикацию паспорта не начинать без отдельного задания.

## Дополнение B.1 — городские фото и права

- Удалена семантическая подмена: portrait category нельзя выбрать как домашний/паспортный city hero. Портрет автора остаётся в authorPhoto и её блоках.
- City imagery expanded to nine distinct Commons photos; source, creator, license, and SHA-256 are in `docs/owner-content/licensed-city-media/manifest.json`. Six derivatives are reproducible through `scripts/prepare-passport-city-media.mjs`; coverage notes are in the adjacent README.
- Owner CMS can read Places for relationship selection but cannot mutate Places. The disposable database has no Place/Route documents, so an actual relationship save remains unverified. No invented coordinates or records were used.
- Private preview and contact flows were checked with headless Playwright. Full-page evidence is saved outside the repository at `D:\AI_WORKSPACE\Projects\phase-b1-acceptance`; local app runs at `http://localhost:3334` in production mode. Preview requires local owner credentials held in the running process and not committed.
- Latest checks: `npm run typecheck`, `npm run lint` (0 errors; 15 existing warnings), `npm run build` (69 pages), owner CMS read/mutation access E2E, and Passport preview E2E at 320/390/768/1440. Production was not touched.
