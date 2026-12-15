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

## Phase B.2 — sitewide editorial & typography

- Worktree: `D:\AI_WORKSPACE\Projects\PoleznoProIrkutsk-phase-b`; branch `task/phase-b1-passport-experience`; baseline `215ae14478f0c10a89653ffc63e06ab71782c5d0`.
- Unified visible-text typography for Lexical CMS and excursions; improved shared heading/read-measure/spacing rules, excursion detail pricing layout, footer legibility, and concise Russian microcopy. Exact approved tariffs and source text are preserved except removal of obsolete confirmation disclaimers.
- `docs/owner-content/phase-b2-editorial-patch.json` packages seven guarded CMS `pricingDetails` updates. Tested dry-run → apply → repeated dry-run (`7` updates, then `7` no-ops) on local disposable `polezno_editor_phase_b1_browser`; no production writes.
- Fixed stale `/explore/irkutsk-history` internal link to the existing `/explore/history` category. Published CMS articles added after build now render on demand while the query remains publication-filtered; article deletions trigger path revalidation.
- Typography tests 4/4 PASS; article-delete revalidation unit test 1/1 PASS; typecheck PASS; production build PASS (69 pages); lint PASS with 0 errors and 15 pre-existing warnings. Browser smoke covered 11 key routes and 320/390/768/1440 widths; no local runtime errors, no public map widget, anonymous preview ends at Payload login, and draft article remains 404.
- A clearly temporary synthetic article in the disposable DB rendered correctly with a real city photo, then was deleted. Final build ran after cleanup; the test slug is 404 and the temporary preview user is absent.
- Preview: `http://127.0.0.1:3336` (local production-mode Next server, `.env.local` points to disposable DB). Full-page evidence is outside Git at `D:\AI_WORKSPACE\Projects\phase-b2-editorial-evidence`.
- No production deployment, database write, push, or merge. Passport visual direction remains subject to Alёна’s owner review; B.2 editorial implementation does not imply that approval.

## Дополнение — финальное покрытие B.2 (2026-11-28)

- Источники CMS сверены на disposable БД: 9 экскурсий, 5 B2B-услуг, 18 фотозаписей; публичный production API сейчас отдаёт 0 статей, а доступный snapshot содержит 8 article slugs без тел. Полные исходники статей доступны в fallback/seed; содержимое закрытого паспорта не раскрывается публично. Локально представлены 2 паспортные записи (проект и взрослая тестовая страница), детская запись отсутствует.
- Guarded patch v2 содержит 22 изменения по стабильным IDs: 7 существующих правок тарифных дисклеймеров, 8 редакционных изменений экскурсий, 5 B2B-описаний и 2 глобальные строки. На disposable DB применено 15 изменений; повторный dry-run: 0 updates / 22 unchanged. Суммы и условия не менялись.
- Исправлены устаревшие обещания о карте и отдельные стилистические/временные несогласованности в восьми статических article source copies. Исправлено узкое мобильное разбиение H1 «ИркутскаяНеКлассика» в шаблоне экскурсии.
- Приёмка 320/390 px для длинного H1: первый токен целиком на строке, scrollWidth совпадает с viewport. Новые full-page screenshots: `D:\AI_WORKSPACE\Projects\phase-b2-editorial-final-evidence`.
- `typecheck`, `lint` (0 ошибок, 15 существующих предупреждений), build (69 страниц), typography 4/4 и delete-revalidation unit 1/1 — PASS. Local preview: `http://127.0.0.1:3336`.
- Полный HTTP article lifecycle draft → publish → edit → unpublish → delete не подтверждён: среда заблокировала запуск локального сценария с временным `REVALIDATE_SECRET`; обход не предпринимался, тестовых lifecycle записей не создавали. Production не изменялся.

## Final operational closeout (2026-11-28)

- Production SHA `54cf82ae484d75c5c89c88b1570252c46b8b6d5d` was checked read-only. Headless live responsive coverage passed for 10 templates × 4 widths; all nine excursion pages and their distinct covers loaded. Public `/passport` remains the placeholder; anonymous preview redirects to Payload login and passport APIs deny access.
- Repaired city-media importer captions so processing notes remain in the source manifest and never enter public media captions/license text. Targeted test and disposable idempotent import rehearsal passed; production media was not reimported.
- Created a controlled 8-article Explore draft package and a Passport readiness package. These are not published; authorship/fact approval and missing passport-specific rules, routes, places, partners, and terms remain owner content inputs.
- Existing production DB/media backup `20261128T103546Z` checksums and archive readability verified; media archive matches shared storage. Scheduled backup timers are present and last runs succeeded.
- Exact local temporary restore-proof folder removal was rejected by the host tool policy. Do not retry via another deletion mechanism. Owner can remove only `C:\Users\vizua\AppData\Local\Temp\vscode-agent-codex-sandbox-mds7FB\polezno-phase-c1-final-restoreproof` in Explorer; verified full backups remain on VPS.
- GitHub repo is the confirmed public IrkPortal repo. Branch `task/phase-b1-passport-experience` had no remote ref; after this closeout commit, push normally and verify the remote ref SHA. Do not force-push or merge. Production SHA is in the branch ancestry.
- No authenticated owner production session was available; production admin mutations were not attempted. Prior disposable Owner CMS E2E remains the evidence for editable relationships.

## Photographic art direction correction (2026-11-28)

- Local-only art direction is committed at `97f10cac59976a19e5078dc27c0a3e40f4787e7d` on `task/phase-b1-passport-experience`; production was not changed.
- The hero and nine excursion covers use page-specific responsive focal positions. Four licensed Commons images were added; original source details, licenses, source/derivative checksums, and reversible mapping are in `docs/owner-content/licensed-city-media/manifest.json` and `art-direction.json`.
- City media captions no longer include processing notes. The importer and local CAS patch recognize only known generated caption patterns; a dry-run against `polezno_editor_phase_b1_browser` returned zero conflicts after cleanup.
- Local production-mode preview: `http://localhost:3337`. Screenshots/contact sheet: `D:\AI_WORKSPACE\Projects\PoleznoProIrkutsk-final-closeout-evidence\photo-art-direction-after`. Adult/child passport preview screenshots were captured with a temporary disposable staff account, then the temporary accounts were deleted.
- `npm run build`, `npm run typecheck`, `npm run lint` (0 errors; existing warnings), responsive Playwright checks, and the targeted city-media metadata test passed. Public `/passport` remains a placeholder; private preview still requires login. No push, merge, or deployment was performed; owner visual approval is pending.

## Редакционная система статей (2026-11-29)

- В коллекции `Articles` включена штатная загрузка и выбор `Media` внутри Lexical через `UploadFeature`; подпись и авторство относятся к конкретному изображению. Публичный рендер выводит подпись, авторство и безопасную ссылку на источник, скрытые медиа не отображает.
- Исправлен дефект PostgreSQL: enum статусов версии статьи не содержал `hidden` и `archived`. Добавлена аддитивная forward-only миграция `20261129_150000_article_version_status_enum`; значения проверены и повторное применение SQL прошло без изменений.
- В disposable DB через CMS проверен сценарий статьи: создание, загрузка и выбор изображения, подпись/авторство, заголовок, цитата, публикация, редактирование, снятие с публикации, revalidation без пересборки и удаление временной статьи. Временные пользователь и медиа удалены; три редакционных материала остались черновиками.
- Предпросмотр проверяет Payload-сессию и роль на каждом запросе. Все ответы `/api/preview` имеют `private, no-store`; анонимный запрос вернул `401`. Страница Explore отдельно проверяет авторизацию при включённом draft mode.
- Локальная среда восстановлена для базы `polezno_editor_phase_b1_browser` на `http://localhost:3336`. Первопричины: отсутствующая роль PostgreSQL из локальной конфигурации, устаревший порт revalidation и блокировка dev HMR для cross-origin `127.0.0.1`. Секрет revalidation в Git не сохранять.
- Typecheck, targeted ESLint, `test:revalidate` (1/1) и production build (73 страницы) прошли. Главная просмотрена; скриншот вне репозитория: `C:\Users\vizua\AppData\Local\Temp\irkportal-editorial-home.png`.
- Дополнительный одноразовый browser E2E для защищённых скриншотов черновиков был отклонён средой исполнения; не обходить отказ. Скриншоты UI-редактора и авторизованного preview трёх материалов не подтверждены. Production не изменён, реальные статьи не опубликованы.

## Admin workspace hardening — завершение (2026-11-29)

- Рабочий HEAD на старте совпадал с `c6a36e16cd921145be9c7ddb20eba5bb055307a4`. 47 ошибок TypeScript воспроизводились в исходниках; lockfile и версии зависимостей соответствовали HEAD. `payload-types.ts` игнорируется Git, старой копии/лога прежней сборки нет, поэтому причину предыдущего заявления о PASS точно установить нельзя. Штатная генерация Payload типов не устранила ошибки.
- Типовые несоответствия исправлены безопасными адаптерами/enum-нормализацией, без отключения typecheck и небезопасных `any`. Production build PASS на 73 страницах, `npm run typecheck` PASS.
- Подтверждён архитектурный дефект Dashboard: custom view повторно оборачивал содержимое в `DefaultTemplate`, уже применяемый Payload. Вложенная оболочка удалена; dashboard/regression checks: 13/13 PASS. Access checks: 11/11 PASS; CRM checks: 11/11 PASS; lead security: 8/8 PASS; CMS checks: 10/10 PASS; targeted ESLint и `git diff --check` PASS.
- Сохранены исправления медиатеки, русских меток, Dashboard и публичного отступа `/map`. Страница `/map` визуально просмотрена, проверена на 320/390/768/1440: горизонтального переполнения нет, 10 изображений загрузились.
- Браузерное окружение предоставило только новую анонимную вкладку; авторизованной вкладки владельца в доступных поверхностях не было. Поэтому фактический просмотр 18 коллекций, 2 globals, трёх закрытых черновиков и сценарий logout с оставшейся draft-cookie не подтверждены. Пароль и пользовательские данные не менялись. Для завершения этой части владелец должен поделиться уже авторизованной локальной вкладкой; пароль сообщать не нужно.
- Скриншоты доступной проверки: `artifacts/admin-workspace/routes-320.png`, `routes-390.png`, `routes-768.png`, `routes-1440.png`, `admin-unauthenticated-login.png`. Административные формы/ Dashboard в авторизованном состоянии не снимались.
- Local production-mode preview: `http://localhost:3336`; public `/passport` остаётся заглушкой. Production, push и merge не выполнялись.

### Продолжение браузерной приёмки после авторизации владельца — 2026-11-29

- Владелец вошёл самостоятельно в уже открытую локальную админку. Проверены Dashboard и 18 коллекционных маршрутов (включая ожидаемо скрытую из меню коллекцию Places), две globals и custom Dashboard. Двойной оболочки нет: одна боковая навигация, один верхний блок аккаунта. Роли, данные и пароль не менялись.
- Проверены формы статьи и экскурсии, списки заявок, статей, медиатеки, фото, услуг, паспортных сущностей и настроек в режиме чтения. Русские подписи и системные действия Payload отображаются по-русски; таблицы показывают названия, статусы и деловые поля, а не сырой JSON. Пользовательские коллекции и реальные материалы не редактировались.
- Три сохранённых черновика открыты через защищённый preview. У двух статей фотографии загрузились; у материала о Мавританском замке нет подтверждённого изображения, поэтому после исправления источник не рисует ложную обложку. В редакторе обнаружено ограничение Payload Lexical: относительный URL внутренней ссылки отображается в anchor как `https://`, хотя сохранённое значение и публичный preview корректны; данные не сохранялись и библиотечный workaround не добавлялся.
- После проверки выполнен штатный logout. `GET /api/preview?collection=articles&slug=ulitsa-karla-marksa-istoriya` без авторизации вернул `401`, `Cache-Control: private, no-store, max-age=0`; переход в `/admin` вернул на `/admin/login`. Имена cookie недоступны инструменту браузера (они HttpOnly), поэтому их наличие отдельно не декодировалось; доступ после выхода проверен фактическим запросом.
- На ширине 390 px меню открывается, ссылка «Экскурсии» переводит в соответствующую коллекцию; после закрытия меню прокрутка страницы остаётся в пределах viewport. Экран проверен также на 320/390/768/1440 по сохранённым измерениям; горизонтального переполнения закрытой страницы нет.
- Ранее пройденные regression suites: Dashboard 14/14, CMS 10/10, CRM 11/11, access/delete guards 11/11. Lead handler/delete guards не менялись в этой задаче. Код геометрии маршрутов также не менялся; отдельного route-geometry test suite в репозитории не найден, поэтому live mutation не выполнялась (локальная база не содержит маршрутов).
- В этой итерации добавлены: корректный переход Dashboard к конкретному черновику, Russian-only Payload locale и честное пустое состояние cover-less статьи. Скриншоты реального UI: `artifacts/admin-workspace/dashboard-after-1440.png`, `dashboard-390.png`, `article-editor-1440.png`, `mobile-menu-390.png`, `excursions-mobile-390-final.png`, `drafts/*-final-desktop.png` и `drafts/ulitsa-karla-marksa-final-mobile.png`. Артефакты локальные и не добавляются в commit.
- Последняя проверка кода до документационного handoff: `npm run typecheck` и `npm run build` PASS (73 страницы); targeted lint PASS; тесты Dashboard/CMS/CRM/access PASS. Текущий preview runtime был перезапущен и работает на `http://localhost:3336`; после logout админка показывает форму входа. Для новой авторизованной проверки владелец входит самостоятельно.
- Production не изменён; push и merge не выполнялись. До финальной фиксации проверить staged allowlist и исключить `artifacts/` и `scripts/reset-local-owner-access.mjs`.

## Responsive typography finalization — 2026-12-15

- Baseline: `e5e168e38f991d80893df5e831dcc7eebcf811c5`; worktree `PoleznoProIrkutsk-engineering-closeout`, branch `task/engineering-ops-closeout-20261201`.
- Изменения: fluid-композиция Hero на телефонах, снятие искусственного `ch`-ограничения, неразрывная связка «к Иркутску», opt-in `nowrap` только для CTA шапки; Russian typography formatter теперь соединяет короткие слова лишь внутри inline-контейнеров Lexical, не через границы блоков.
- Добавлены 2 регрессионных теста границ Lexical blocks; расширен visual matrix до 430/1920/2560 и добавлен запуск Microsoft Edge через `VISUAL_MATRIX_BROWSER=msedge`.
- Проверки: typography 16/16, source-normalization check 0 изменений, targeted ESLint PASS, TypeScript внутри Next build PASS. Сборка без env остановилась на требовании `PAYLOAD_SECRET`; повторная локальная попытка с временным непубличным секретом и инертным DB URL успешно скомпилировала приложение и типы, но сбор статических страниц завершился `ECONNREFUSED 127.0.0.1:1` — доступной disposable PostgreSQL нет. `build:release:isolated` штатно требует `PHASE15_DISPOSABLE_DATABASE_URL`; он не был передан.
- Визуальный прогон: read-only Microsoft Edge на 67 URL sitemap во всех 10 ширинах 320–2560: все ответы 200, горизонтального overflow не выявлено. Ключевые шаблоны и реальные опубликованные фото/тексты просмотрены по representative screenshots в `D:\AI_WORKSPACE\Artifacts\irkportal-responsive-typography\candidate-overlay\reviewed-samples`; Hero отдельно проверен CSS/DOM overlay кандидата.
- Ограничение: overlay использовал публично доступный production-контент без записи, а не изолированную копию CMS; поэтому изолированная CMS typography и точный локальный visual regression полного шаблонного набора остаются `NOT VERIFIED`. Локальный dev server на `3338` не слушал; текущая среда не содержит безопасной disposable DB/секрета. Не переносить это ограничение в production acceptance и не менять production ради теста.
- Production, CMS, Git remote и deployment не менялись. Код оставлен к объединению со следующим релизом CMS Owner Experience; публичный запуск этого кандидата не выполнялся.

## Release pipeline execution-discipline closeout — 2026-12-15

- Baseline: `1d4216e9b6179c13e946f918fd914b353db4df40`; worktree `irkportal-release-wt-20261215-1d4216e9`, branch `task/engineering-ops-closeout-20261201`.
- Изменения pipeline: ранние storage/SSH/source/QA guards, opt-in owner-media import, артефакт с exact SHA/runtime/lockfile/QA identity, reusable/resumable exact transfers, migration no-op, поздняя production lock boundary, свежий backup до stage, сохранение артефакта при QA failure и структурированная диагностика этапов/rollback.
- В manifest schema 3 добавлен streaming fingerprint от sanitized `pg_dump --data-only`; private users/leads и служебные Payload row data исключены. Build restore проверяется против исходного снимка, а свежий backup перед staging обязан совпасть с CMS fingerprint и версией `pg_dump`; иначе stale artifact блокируется до transfer/stage.
- QA browser flow автоматизирован существующим `test-passport-owner-cms.mjs`; повторный QA может использовать проверенный build без пересборки. Owner media остаётся opt-in; production content не импортируется обычным release.
- Targeted проверки: Linux/WSL Node `v22.23.5`, `node --check` трёх изменённых `.mjs` и тестового файла, `node --test tests/external-release-pipeline.test.mjs` прошли; итог - 41/41, 223 ms. `git diff --check` прошёл. ESLint не запускался: локальный `node_modules` отсутствует; инструменты не устанавливались.
- Изменённые файлы: `.codex/handoff.md`, `lib/external-release-pipeline.mjs`, `scripts/release-external.mjs`, `scripts/cms-owner-browser-session.mjs`, `tests/external-release-pipeline.test.mjs`, `docs/ops/PRODUCTION_ROLLOUT_RUNBOOK.md`; release tasks требуют точного staging allowlist.
- Production, staging, remote branch, CMS, push и deployment не менялись. Production execution нового pipeline остаётся не доказанным и запрещён текущим заданием; application build не запускался, так как прикладной код не менялся.
