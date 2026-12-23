# Production rollout — single directory

Production deployment for IrkPortal uses `/var/www/polezno` as the active application directory. Keep exactly one verified previous application at `/var/www/.polezno-old-<sha>` throughout the rollback window; this is a single-directory rollback copy, not an immutable-release architecture. The staging process on port 3000 remains separate; do not point production PM2 at staging.

## Текущий workflow: внешний Linux/WSL артефакт

Тяжёлую сборку Next.js на production VPS не запускать. Актуальный entrypoint — `npm run release:production`; сборка выполняется в Linux/WSL на Node `v22.23.5`, а deployment использует существующий single-directory runner. Новый runtime хранится в `/var/www/polezno-shared/runtime/node-v22.23.5/bin/node`. Production PM2 остаётся непривилегированным (`deploy`), staging на порту 3000 не изменяется.

Применяется существующая SSH-аутентификация с обычной проверкой host key. В `IRKPORTAL_SSH_KEY` указывается путь к существующему Windows-ключу; не копировать его в WSL, проект или release artifact.

Runner автоматически разрешает Windows-формат `.git` указателя связанного worktree в путь `/mnt/<диск>` и применяет совместимую с checkout настройку окончаний строк. Remote `fetch`, `push` и проверка SHA выполняются через Windows Git (`git.exe`) и существующий Git Credential Manager, с отключёнными интерактивными prompt и ограниченным таймаутом; локальные Git-проверки и сборка остаются в WSL. Ручное изменение Git-метаданных или копирование credentials после переноса дистрибутива не требуется.

PM2 preflight, acceptance и rollback используют один нормализованный контракт raw `pm2 jlist`. Он сверяет обязательные поля, PID, статус, Node runtime и рабочий каталог; принадлежность портов подтверждается отдельно по фактическим сокетам `ss`, так как PM2 может передавать порт аргументом приложения. Значения переменных окружения в диагностику не выводятся. Отказ acceptance и ошибка rollback сохраняются раздельно.

Для запуска из Windows PowerShell используйте одну команду-цепочку: обычный `git push` выполняется Windows Git через Git Credential Manager, а Linux-проверка, сборка и SSH deployment выполняются в Ubuntu WSL. Подставьте полный target SHA и текущий production SHA; команда проверяет точный remote SHA до передачи управления WSL:

```powershell
$sha='<полный-SHA>'; $current='<текущий-production-SHA>'; $repo='D:\AI_WORKSPACE\Projects\PoleznoProIrkutsk-engineering-closeout'; git -C $repo push origin "$($sha):refs/heads/task/phase-b1-passport-experience"; if ($LASTEXITCODE -ne 0) { throw 'Windows Git push failed.' }; $remote=(git -C $repo ls-remote origin refs/heads/task/phase-b1-passport-experience).Split()[0]; if ($remote -ne $sha) { throw 'Remote branch SHA does not match the candidate.' }; wsl.exe -d Ubuntu-24.04 -- bash -lc "cd /mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk-engineering-closeout && PATH='/opt/node-22.23.5/bin:/usr/bin:/bin:/mnt/c/Program Files/Git/cmd' IRKPORTAL_SSH_KEY=C:/Users/vizua/.ssh/irkportal_ed25519 npm run release:production -- --sha $sha --expected-current-sha $current --execute"; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
```

Без `--execute` выполняется read-only план: точный clean SHA, production health/SHA, PM2, process cwd, порты 3001/3000, свободное место и наличие stage. Полный процесс запускается командой:

```bash
npm run release:production -- --sha <полный-SHA> --expected-current-sha <текущий-production-SHA> --execute
```

Полный pipeline устанавливает локальную и серверную блокировки; создаёт checksummed backup PostgreSQL и shared media; восстанавливает его в новую disposable-БД с исключением записей `users`, `leads`, их relations и Payload jobs/preferences; извлекает точный commit через `git archive` во временный каталог ext4 внутри Ubuntu VHDX на D:; выполняет `npm ci`, Lexical API E2E, build и проверку media references только там; формирует SHA-256 manifest в каталоге артефактов на D:; отправляет обычный fast-forward push целевой ветки; передаёт артефакт по SSH; активирует точный SHA существующим runner; проверяет health, публичные страницы, паспорт, три опубликованные статьи, sitemap, robots, CMS-вход, PM2 и оба порта. Production DB URL не передаётся сборке; production `db:push` не выполняется.

До сетевого preflight и повторно непосредственно перед `npm ci` pipeline проверяет свободное место смонтированных томов Windows `C:` и `D:` через Linux `statfs`: по умолчанию требуется не менее 8 GiB на `C:` и 20 GiB на `D:`. Порог можно адресно переопределить байтами через `IRKPORTAL_MIN_FREE_C_BYTES` и `IRKPORTAL_MIN_FREE_D_BYTES`. Каталог проверенного release-артефакта по умолчанию расположен на `D:`: `/mnt/d/AI_WORKSPACE/Artifacts/irkportal-releases`; переопределённый путь также обязан разрешаться внутри `/mnt/d`. Недостаток места или недоступный том останавливает pipeline до сборки.

Отдельные режимы:

```bash
npm run release:production -- --sha <полный-SHA> --build-only --execute
npm run release:production -- --sha <тот-же-SHA> --deploy-artifact --execute
```

Вторая команда повторно сверяет manifest/checksum и production SHA с backup снимка. При изменении live SHA артефакт не активируется. Артефакт и manifest остаются в указанном каталоге `D:`; временные rehearsal-файлы создаются в WSL temp (виртуальный диск дистрибутива расположен на `D:` после штатного переноса). В артефакт не входят `.git`, `.env*`, тесты, дампы, ключи, QA-файлы и приватные исходники владельца. Отправка `git push` сама deployment не запускает.

Для отката используется только существующий runner на сервере:

```bash
cd /var/www/polezno
/usr/bin/node scripts/rollback-single-directory-production.mjs \\
  --expected-hostname cv8301755.novalocal \\
  --expected-current-sha <текущий-SHA> \\
  --previous-sha <предыдущий-SHA> \\
  --execute
```

Откат возвращает код приложения и сохраняет новые данные БД. Полный restore production dump не выполняется автоматически. Если `/var/lock/irkportal-production-release.lock` остался после аварийного прерывания, новый pipeline останавливается; освобождать lock можно только после проверки, что никакая активация/сборка не продолжается.

## Release pipeline lifecycle contracts (2026-12-15)

Существующий внешний runner до сетевой передачи проверяет Windows-путь SSH-ключа и точную чистую ревизию, наличие свободного места на C:/D:, готовность локального PostgreSQL и QA, а затем проверяет возможность fast-forward целевой ветки до затратной сборки. Артефакты на D: содержат manifest схемы версии 3 с точным SHA исходников, хешем lockfile, версией и fingerprint Node, размером и checksum архива, идентичностью исходного snapshot, fingerprint данных CMS и статусом браузерной приёмки. Fingerprint - это потоковый SHA-256 детерминированного вывода `pg_dump --data-only`; строки пользователей, лидов и служебных Payload-сессий, jobs и preferences исключаются. Сохраняются только хеш и версия клиента `pg_dump`. Перед staging свежий deployment backup обязан совпасть с build snapshot по fingerprint данных CMS и версии `pg_dump`; независимое от Git изменение контента блокирует использование устаревшей сборки.

Режим только сборки не захватывает production activation lock, не выполняет push, staging или активацию. Блокировка production начинается после локальной сборки, необязательной браузерной приёмки и отправки точного commit - непосредственно перед финальной проверкой production baseline. Свежий deployment backup создаётся под блокировкой; ранний source snapshot используется только для изолированных сборки и QA. Метаданные блокировки содержат release ID, целевой SHA, hostname, PID и время начала. Lock не удаляется только из-за его возраста.

До передачи байтов архивов runner проверяет серверное свободное место под остаток передачи, распакованный application/runtime/media payload и резерв; непосредственно перед распаковкой проверка выполняется повторно. Установленный Node runtime повторно используется только при совпадении закреплённой версии и файлового fingerprint. Удалённый архив повторно используется при совпадении размера и SHA-256; частичная передача продолжается только при совпадении её префикса с локальным артефактом. Конфликтующие файлы сохраняются и отклоняются. Проверенные локальные артефакты на D: сохраняются после ошибки передачи или QA.

Импорт фотографий заказчицы не входит в обычный релиз приложения. Для подготовки и импорта отдельного media-пакета требуется явный флаг `--import-owner-media`; защита публикации и CMS-записи не меняется. Если запрошена изолированная браузерная QA, артефакт с отметкой `pending` или `failed` нельзя развернуть. При исправлении только тестовой обвязки тот же артефакт можно перепроверить без повторной сборки:

```bash
npm run release:production -- --sha <full-sha> --qa-artifact --execute
```

Команда восстанавливает указанный в артефакте production snapshot в санитизированную одноразовую локальную БД, устанавливает зависимости по lockfile, повторно использует готовый `.next`, запускает существующий CMS browser test, атомарно обновляет QA-отметку и удаляет только собственные disposable-БД/роль/временные файлы. Push и deployment не выполняются. Отдельный media-релиз также требует явного opt-in:

```bash
npm run release:production -- --sha <full-sha> --deploy-artifact --import-owner-media --execute
```

## Fixed production identity

| Item | Value |
|---|---|
| Server | `79.174.91.110` / `cv8301755.novalocal` |
| Current application directory | `/var/www/polezno` |
| PM2 | `polezno-production`, user `deploy`, port `3001` |
| Database | `polezno_production` |
| Environment | `/var/www/polezno-shared/env/production.env` |
| Persistent media | `/var/www/polezno-shared/media` |

## Historical procedure (deprecated; do not use for current releases)

1. Require a clean local worktree and pin the full target SHA. Confirm it contains the approved pack and its manifest.
2. Check current hostname, PM2/cwd/port, public health, active links, disk space, Nginx port target, systemd and cron references. Do not delete a directory used by PM2, a live symlink, or staging.
3. Remove only exact obsolete production/rollback directories that are not active and whose SHA is available from Git. Preserve active staging and all shared data.
4. Create the source transport from the exact commit with `git archive`; compute a SHA-256 checksum and transfer the archive plus checksum over verified SSH. Extract it under `/var/tmp/polezno-source-<sha>` and write `.phase-a-source-sha` containing that exact SHA. Do not include `.git`, local `node_modules`, `.next`, `.env*`, or private owner files.
5. Transfer the nine owner photos separately to a temporary path outside the app directory and verify `docs/owner-content/photo-manifest.json` checksums.
6. Set `PHASE_A_DISPOSABLE_BUILD_DATABASE_URL` to the isolated Phase A rehearsal database forwarded to the VPS. Run the deployment runner in dry-run mode first, then `--build-only --execute`, with `--expected-hostname cv8301755.novalocal --expected-sha <full-sha>`. The build never uses production DB. The runner installs with `npm ci`, builds as `deploy` in a temporary same-filesystem directory, and requires build identity to match the transported SHA.
   Restore that build database from the latest verified production backup before content/media imports. Do not reuse a rehearsal clone that has accumulated previous import attempts: Payload may assign different filenames to duplicate uploads. Before activation, compare every prerendered `/api/media/file/<filename>` reference with `/var/www/polezno-shared/media` and reject the build if any file is missing.
7. Immediately before the first production data write, run `scripts/backup-phase-a-predeploy.sh` from the transported source with `TARGET_RELEASE_SHA=<full-sha>`. Keep its backup ID for subsequent steps. It uses the existing `backup-db.sh` and `backup-media.sh`, creates metadata, checks SHA-256, and verifies `pg_restore -l` and `tar -tzf`.
8. With `NODE_ENV=production`, apply `scripts/migrate-phase-a.mjs` with explicit `--allow-production --expected-database polezno_production --expected-hostname cv8301755.novalocal --expected-sha <full-sha> --backup-id <stamp>`. The script loads the shared environment via the staged `.env.production` link.
9. Run the approved content importer dry-run and then `--apply` with the same target guards. Import photos with `scripts/phase-a-import-owner-media.mjs --import --allow-production` and the exact database/host/SHA/backup flags. Run the publisher dry-run, then `--publish --allow-production --owner-approved` with the same guards. Existing records are preserved; a mismatch in existing approved fields blocks publication.
10. Use the staged build to apply the additive migration and guarded imports. Run import/publish dry-runs before each explicit apply/publish. Keep the production admin account unchanged.
11. Run `scripts/deploy-single-directory.mjs --activate --execute ...`. It moves the built tree into `/var/www/polezno`, starts `polezno-production` with the pinned direct Next runtime, checks local health/SHA/DB, and keeps `/var/www/.polezno-old-<previous-sha>` available through acceptance and the subsequent rollback window. On activation failure, it attempts to restore the previous verified app.
12. Verify public HTTPS pages, media URLs, catalog counts, tariff variants, B2B, passport placeholder, admin availability, PM2 process identity, port 3001, restart count, DB and media links. Do not submit production leads or send test notifications.
13. Only after acceptance, run the exact-path cleanup command `npm run ops:cleanup:production -- --expected-hostname cv8301755.novalocal --expected-sha <full-sha> --retain-sha <previous-working-full-sha> --execute`. Cleanup refuses to execute without the full prior SHA and a matching `/var/www/.polezno-old-<sha>` identity/runtime/media/env link. It retains that rollback directory and removes only other allowlisted, unreferenced candidates. Never clean the verified artifact in `D:\AI_WORKSPACE\Artifacts\irkportal-releases` or required backups as part of this command. Then remove only the exact transport archive, source extraction, and photo staging directory after checking their identities. Record before/after disk usage.

## Recovery

The live database migration is additive and is not automatically reversed. After acceptance, the verified previous application remains at `/var/www/.polezno-old-<previous-sha>`. Use `scripts/rollback-single-directory-production.mjs --expected-hostname cv8301755.novalocal --expected-current-sha <target-sha> --previous-sha <previous-sha> --execute` to restore the previous app while preserving the additive schema and new data. The matching verified artifact and backup remain in their existing locations. Restore the DB only from the verified backup into production after assessing writes made since the backup; never restore blindly. Shared media is independent and remains in place unless its own integrity check fails.

## Phase B release additions

- The B.1 article preview remains private; only the `/passport` placeholder is public. Never seed the owner preview fixtures in production.
- Rehearse both registered migrations on a fresh disposable restore. Use `node --import tsx/esm scripts/migrate-phase-b.mjs --rehearsal --expected-database <local-polezno_editor_phase_b1-name>` with `DATABASE_URL` for dry-run, then add `--apply`. Repeat the command and verify the migration ledger is a no-op.
- Import Commons city photos with `scripts/import-phase-b-city-media.mjs` (default dry-run); production apply requires `--allow-production --owner-approved --apply` and the same hostname/SHA/backup ID used by the migration. It imports only manifest-listed media/photos, assigns only missing/known owner-portrait excursion covers, and never creates passport fixtures.
- Apply the approved visual mappings with `npm run media:phase-b:art-direction -- --expected-database polezno_production --expected-hostname cv8301755.novalocal --expected-sha <full-sha> --backup-id <stamp> --allow-production --owner-approved` for dry-run; append `--apply` only after the output shows all nine expected cover compare-and-swap values and the expected previous hero. The runner preserves conflicting owner edits and reads the exact source/derivative/license/visible adaptation details from the tracked media manifest.
- For a disposable production-snapshot rehearsal, use `--rehearsal --expected-database <polezno_editor_phase_b1_name>` and `DATABASE_URL` pointed at loopback; the build runner accepts these same named B.1 databases only on localhost.
- Licensed photo detail pages show the original source filename, author, source page, license link, and any documented adaptation note. The adaptation note applies to that image only; CC BY-SA does not extend to the surrounding site.
- Apply `scripts/apply-phase-b2-editorial-patch.mjs` first as dry-run, then with `--allow-production --owner-approved --apply` and the same release guards. It updates only allowlisted fields still equal to their approved `before` value; administrator edits are preserved and reported as conflicts.
- The protected production operations require `NODE_ENV=production`, the verified app identity artifact, `cv8301755.novalocal`, `polezno_production`, and a fresh checksummed backup. They do not use `db:push`.

## Do not use

- `npm run deploy:immutable` or any immutable release switch.
- `git pull origin master`, production `db:push`, or the legacy Beget bootstrap script.
- The staging PM2 process or port 3000 for public production.
- Wildcard deletion under `/var/www`; cleanup must use verified exact paths.


### Дополнение для STAGE 5

Защищённый запуск миграций проверяет и применяет добавления к перечислениям навигации и полям печатей паспорта до активации. Если журнал и проверяемые признаки схемы расходятся, активацию прекращают. Репетиция на локальной схеме подтвердила планирование, применение без изменения количества существующих записей и идемпотентность.

Предрелизная проверка STAGE 5 остановилась по лимиту свободного места на C: доступно 5,17 ГиБ при минимуме 8 ГиБ. Действующий production на момент проверки — `b0501e3dc6b8ea8ffe00f107e783cf75eaf3b3b5`. После устранения нехватки места повторить штатную проверку для полного SHA кандидата. До активации получить и проверить предусмотренные backup и восстановление, затем использовать единый релиз и штатный порядок отката.


### Фактический релиз STAGE 5

Активирован `60a008674b948d5e91a4f851c3a9ed370efa92f1`, предыдущий релиз — `b0501e3dc6b8ea8ffe00f107e783cf75eaf3b3b5`. Финальный backup — `20261220T124922Z`. Проверка отката в режиме dry-run нашла сохранённый предыдущий каталог приложения. Фактический откат не потребовался.

Для этого запуска подписанный клиент Ubuntu `pg_dump` 16.15 был выбран только для процесса release pipeline. Проверка отпечатка и системный клиент WSL сохранились. Две попытки до сборки остановились из-за различия версий клиента. Ещё одна дошла до репетиции и остановилась из-за ожидания трёх миграций. Исправление проверило все пять записей. Успешная production-сборка выполнена один раз.

Фактические этапы в секундах: preflight 6,6; исходный backup 6,4; восстановление 168,5; сборка 204,3; упаковка 348,0; push 12,2; deploy preflight 4,4; финальный backup 6,2; передача и staging 985,3; миграции 7,8; активация 5,5; штатная приёмка 12,5.

Локальные журналы и скриншоты хранятся в `D:\AI_WORKSPACE\Artifacts\irkportal\stage5-final`. Проверки кабинетов, авторизованное обновление контактов и наполнение каталога печатей отслеживаются в Master Roadmap.

### Консолидация рабочего пространства

Два чистых worktree перенесены средствами Git в D:\AI_WORKSPACE\Projects\PoleznoProIrkutsk\Worktrees: release-70a27bf и editor-journey. Их HEAD и чистое рабочее состояние проверены. Материалы final-closeout-evidence перенесены в Artifacts внутри корня проекта с проверкой хешей файлов верхнего уровня. Прежний путь сохранён junction для совместимости.

Общая Git-база остаётся в корневом checkout. В нём сохранены 37 изменений и неотслеживаемых объектов. Активный engineering-closeout, окружение V3 и общие артефакты на D: пока сохраняют прежние пути. Smoke V3 завершился таймаутом HTTP, PostgreSQL 16/main online. Полная консолидация пока не подтверждена.


### Продолжение консолидации

Общие артефакты и release archives перенесены в корень проекта: Artifacts/acceptance и Artifacts/releases. Архивы находятся в Archive/preserved. Worktrees owner-e2e-fix и phase-a перенесены штатным Git в Worktrees. Старые адреса сохранены junction для совместимости журналов и скриптов.

Штатный git worktree move engineering-closeout в Repository вернул Permission denied. Checkout сохранён на месте. Для завершения переноса нужно закрыть сеансы и процессы с открытым текущим каталогом engineering-closeout, затем повторить git worktree move из другого каталога. Общая Git-база и пользовательские изменения корневого checkout сохраняются.


### Завершение переноса активного checkout

Дополнительно перенесены через Git worktree phase-b, phase-a-baseline и pipeline-history. У каждого сохранены HEAD и рабочие изменения. Совместимые старые адреса сохранены junction. Общая Git-база исторической ветки pipeline-history остаётся в irkportal-release-src-20261215-1d4216e9. Она обслуживает этот worktree и пока не перемещена.

Повторный перенос engineering-closeout из внешней рабочей директории вернул Permission denied. В системе обнаружен PowerShell PID 18176, родитель Codex PID 10536, с командой, содержащей путь engineering-closeout. Права каталога наследуются, владелец vizua. Наличие ссылки в команде не доказывает конкретную файловую блокировку. Процессы принудительно не завершались.

Для продолжения закройте старые сеансы Codex, использующие engineering-closeout. Откройте новую сессию в D:\AI_WORKSPACE\Projects\PoleznoProIrkutsk. Краткое задание: перенести engineering-closeout в Repository через git worktree move, сверить HEAD и diff, обновить рабочие абсолютные пути с проверкой V3, затем удалить только junction с устранёнными зависимостями. Сохранить общую Git-базу, stash, пользовательские файлы и второй исторический репозиторий. Production не изменять.

Последняя smoke-проверка V3 подтвердила HTTP health status ok, database up, app up и PostgreSQL online. TMPDIR задан на D: в проектном Temp. npm и Playwright находятся в общей Ubuntu-24.04 на D:. Junction остаются необходимыми для старых журналов, launcher и ссылок release pipeline. Удалений и подтверждённого освобождения места в этом проходе нет.


### Финальное перемещение checkout

engineering-closeout перенесён через git worktree move в Repository. Причиной блокировки оказались рабочие директории пяти старых запусков V3 и их процессов WSL. После адресного завершения этих запусков перенос прошёл. Вторая Git-база сохранена целиком в Archive/pipeline-repository. git worktree repair восстановил её связь с Worktrees/pipeline-history. Старые адреса сохранены junction для совместимости исторических артефактов и инструкций.

## 2026-12-23: релиз ac4efdd и политика одной production-копии

- Принят `ac4efdd8fe082f307494fb452f876525ae1cd7c1` (артефакт SHA256 `4d424cdbae1274b459432387c62f970684fe941a7fa12a42b6aa3458dbbaf272`). Предыдущая рабочая версия `60a008674b948d5e91a4f851c3a9ed370efa92f1` остаётся в проверенном rollback-каталоге. Git обновлён, локальный и публичный health PASS, все smoke-маршруты HTTP 200; /passport: «СМИ о нас», две ссылки опубликованы, черновик отсутствует.
- При первом выпуске проверка совпадения snapshot остановилась из-за разных patch-версий pg_dump. Применён изолированный официальный pg_dump 16.15 (как на VPS) без ослабления контроля. Опциональный путь `IRKPORTAL_LOCAL_PG_DUMP` должен указывать на проверенный бинарник. Добавлена шестая охраняемая миграция паспортных СМИ.
- Промежуточный ce0d7a9 прошёл миграцию и активацию, но четыре транспортные ошибки публичного HTTP smoke запустили штатный откат. База сохранила аддитивную миграцию по контракту. Новый артефакт собран с актуального snapshot, транспортные ошибки read-only HTTP-проб получили ограниченные повторные попытки, исходные HTTP/SHA/content gates не ослаблены; 45 тестов pipeline PASS. Проверенная предварительная передача SCP в точный .part затем повторно подтверждена штатным pipeline (SHA256 и размер, reuse). `--deploy-artifact` создаёт собственный изолированный временный каталог. Финальный backup перед активацией: `20261223T140755Z`.
- Влад согласовал постоянное хранение ровно одной проверенной **production**-копии с автоматической ротацией после успеха создания новой ежедневной копии. Одноразовая проверенная очистка удаляла только классифицированные архивы production; staging, неактивная предыдущая версия приложения и локальные артефакты кода независимы. Установлен `/usr/local/sbin/irkportal-retain-one-production-backup.py` из `scripts/retain-one-production-backup.py` и drop-in `/etc/systemd/system/polezno-production-backup.service.d/retain-one.conf` с ExecStartPost. Проверенный реальный цикл 23.12.2026: `20261223T141532Z`, service Result=success, hook exit 0, release backups=0, production daily=1, health PASS. Новая копия проверяется по SHA256, pg_restore -l, tar -tzf; старая не удаляется до этих проверок. При активном релизе или более новой release-копии ротация откладывается. После будущих успешных релизов при необходимости выполнять согласованную однократную ротацию, сначала dry-run и затем execute, не удалять источник snapshot до завершения приёмки. После ротации старое исходное имя backup из манифеста артефакта может быть недоступно для отдельного повторного QA; это осознанный выбор владельца. Для повторного QA создавать новый восстановимый snapshot, не ослаблять проверку.
- После принятия очищен единственный устаревший каталог b0501e3, его локальный архив подтверждён. Предыдущий работоспособный SHA 60a0086 сохранён. Свободно 8.8 GB, shared media/env/staging сохранены. Дизайн E5.A принят как направление, но новая визуальная концепция не вошла в этот релиз.
