# Session Handoff — IRKPORTAL Phase A

## Статус

`PARTIAL / NOT READY TO RELEASE` — подготовлены воспроизводимая локальная миграция, импорт согласованного контента и релизный runbook. Production, master и push не затрагивались. Commit текущего release-preparation изменения фиксируется отдельно.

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
- `npm run build` — PARTIAL: app compile и TypeScript проходят, затем Next page-data workers запускают интерактивный Payload schema-push prompt. Prompt был прерван без подтверждения; полноценный build не завершился.
- В `payload.config.ts` schema push закреплён `false`; после этого повторный build всё ещё показал prompt, поэтому требуется выяснить источник/устаревший worker config. Ни одна предлагаемая операция schema push не была подтверждена.
- Migration runner применён дважды на изолированной БД: первый запуск применил 36 additive SQL statements и ledger entry; повторный запуск no-op. Старые excursion и CRM lead fixture сохранены. Это проверка custom versioned SQL runner, не Payload CLI.
- `npm run test:content-intake` — 13 passed.
- Browser E2E: CMS редактор и тарифы; preview экскурсии и каталога из 9 черновиков; пять B2B-направлений; отправка формы и запись в disposable CRM с корректным slug/title; публичная `/map` без карты и черновиков; фотографии загружаются.
- Responsive: 320/390/768/1440 px на главной, `/map`, `/business`, `/passport`; горизонтального overflow и broken images не обнаружено. Passport имеет `noindex, nofollow`.
- Disposable DB: проверены 9 экскурсий, 5 B2B услуг, 9 owner media, dry-run, повторный media import без дублей, explicit publish 14 записей и Lead→CRM readback. Browser: public draft list пустой, anonymous preview вернул 401, CRM lead сохранил excursionSlug/sourceTitle.

## Требует подтверждения / препятствует релизу

- Production migration, media import и content publication не выполнялись. Нужны подтверждённые production backup IDs и разрешённое окно выпуска.
- Удаление disposable PostgreSQL БД и созданных тестовым seed media-файлов отклонено sandbox safety policy для деструктивных команд; эти локальные артефакты остаются вне Git и не относятся к production.
- Permanent shared media symlink/storage не был доступен для проверки вне disposable worktree; Browser E2E подтвердил локальные файлы только.
- Payload Admin authenticated edit-save-preview path не был проверен в браузере. Draft anonymous denial проверен.
- Production topology/backup/rollback не проверялись (read-only доступ не предоставлен/не использовался).
- Build требует устранить вызов `pushDevSchema` из Next page-data workers и повторить полный production build на disposable DB.
- Telegram архивы/индекс не обнаружены и не использовались; фотографии предоставлены отдельно и обработаны.

## Release boundary

Локальный disposable тест содержит published записи после проверки публичного каталога; production content не затронут. На production публикация ни одной записи не выполнялась. Release candidate НЕ готов до устранения build prompt и доказательства постоянного shared media storage и админского edit-preview пути. Production deploy не выполнялся.
