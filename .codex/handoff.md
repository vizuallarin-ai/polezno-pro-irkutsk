# Session Handoff — IRKPORTAL Phase A

## Статус

`PARTIAL / NOT READY TO RELEASE` — подготовлены воспроизводимая миграция, импорт согласованного контента и release runbook. Production DB/filesystem, master и remote не изменялись.

## Реализовано

- Девять предложений экскурсий из owner PDF импортируются в Payload с сохранёнными тарифными вариантами, доплатой за участников и условиями. У «Секретов Карла Маркса» три отдельных варианта в одном предложении. Владелица подтвердила контент и тарифы 2026-11-27; локальный явный publish сценарий опубликован на disposable DB.
- Добавлены редактируемые тарифные строки, проверка публикации по owner confirmation, CMS preview/exit preview и noindex для черновиков.
- Добавлена Payload collection для пяти B2B-направлений с черновиками, редактированием, preview и publication status.
- Найдены все девять фотографий в `owner-content-private/фото на сайт`; воспроизводимый checksum-проверяемый импорт использует Payload media pipeline и стабильные IDs. 101.jpg закреплён за Hero, 055.jpg — за автором. Не используются как ложные иллюстрации конкретных экскурсий; оригиналы не добавлять в Git.
- `/map` публично скрывает карты и неподтверждённые черновики; геометрия и компоненты карт сохранены.
- `/passport` — noindex-заглушка; пункт стоит первым в основном меню.
- Исправлена передача slug/title экскурсии в существующий Lead/CRM сценарий и обработка необязательных пустых полей формы.

## Проверки

- `npm run typecheck` — PASS.
- `npm run lint` — PASS, 0 errors, 14 warnings.
- `npm run build` — PASS после исправления root cause: production сборка завершилась с 60 статическими страницами без schema prompt.
- Root cause установлен: `prodMigrations` в config запускал automatic `migrate()` из Payload `connect()` в production worker; мигратор обнаружил `payload_migrations` entry `dev:-1` и запросил подтверждение. Удалён auto-run из app config; миграция выполняется только явной командой.
- Production code baseline: live `/api/health` подтвердил SHA `ccdc7c306b63243cbfa74d97f82cf249ec6cca40`. `git diff ccdc7c3..2b22865` по Payload schema показал изменения только в Excursions; snapshot и migration parent связаны от этого baseline. Добавлено 16 additive DDL statements для 14 полей и 2 индексов; `IF NOT EXISTS` поддерживает поля, уже добавленные прежним Phase A кодом.
- Disposable runner (созданный первоначально из 2b schema) сохранил excursion и CRM lead fixture; 36 statements миграции применялись ранее, повторный вызов был no-op. Дополнительные 16 statements проверены в rollback-only PostgreSQL transaction на temp fixtures. Это не полный restore актуальной live DB schema.
- `npm run test:content-intake` — 13 passed.
- Browser E2E: CMS редактор и тарифы; preview экскурсии и каталога из 9 черновиков; пять B2B-направлений; отправка формы и запись в disposable CRM с корректным slug/title; публичная `/map` без карты и черновиков; фотографии загружаются.
- Responsive: 320/390/768/1440 px на главной, `/map`, `/business`, `/passport`; горизонтального overflow и broken images не обнаружено. Passport имеет `noindex, nofollow`.
- Disposable DB: проверены 9 экскурсий, 5 B2B услуг, 9 owner media, dry-run, повторный media import без дублей, explicit publish 14 записей и Lead→CRM readback. Browser: public draft list пустой, anonymous preview вернул 401, CRM lead сохранил excursionSlug/sourceTitle.

## Требует подтверждения / препятствует релизу

- Production migration, media import и content publication не выполнялись. Нужны подтверждённые production backup IDs и разрешённое окно выпуска.
- SSH `ckr-deploy` по доступному ключу тайм-аутится во время banner exchange; актуальные live DB schema, PM2 topology, backup IDs и shared media path независимо проверить нельзя. Public health подтвердил app SHA, но не схему.
- Админский user создан только в disposable DB, но browser inventory недоступен; авторизованные Payload Admin edit/save/preview/publish не подтверждены.
- Актуальный production backup/restore и rollback не проверены; доступные локальные архивы датированы 2026-11-07/08 и не подтверждают свежую release backup.
- Удаление disposable PostgreSQL БД и созданных тестовым seed media-файлов отклонено sandbox safety policy для деструктивных команд; эти локальные артефакты остаются вне Git и не относятся к production.
- Permanent shared media symlink/storage не был доступен для проверки вне disposable worktree; Browser E2E подтвердил локальные файлы только.
- Payload Admin authenticated edit-save-preview path не был проверен в браузере. Draft anonymous denial проверен.
- Production topology/backup/rollback не проверялись (read-only доступ не предоставлен/не использовался).
- Build требует устранить вызов `pushDevSchema` из Next page-data workers и повторить полный production build на disposable DB.
- Telegram архивы/индекс не обнаружены и не использовались; фотографии предоставлены отдельно и обработаны.

## Release boundary

Локальный disposable тест содержит published записи после проверки публичного каталога; production content не затронут. На production публикация ни одной записи не выполнялась. Release candidate НЕ готов до read-only проверки production schema, Admin E2E, shared media, актуального backup/restore/rollback. Production deploy не выполнялся.
