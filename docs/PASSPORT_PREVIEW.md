# Локальный закрытый предпросмотр паспорта

Предпросмотр предназначен для локальной приёмки. Он не открывает полноценный паспорт публично и не использует production-базу. Публичный `/passport` остаётся страницей «В разработке».

1. Создайте отдельную локальную копию схемы Phase A и примените [миграцию для disposable-БД](PASSPORT_DISPOSABLE_MIGRATION.md). Укажите эту базу в локальном окружении приложения.
2. На disposable-копии восстановите предоставленные фото через существующий Payload media importer. Он принимает только явно названные локальные Phase A / Phase B.1 rehearsal-БД, проверяет SHA-256 каждого исходника и сохраняет стабильные media IDs. Укажите точное имя своей disposable-БД:

```powershell
$env:PHASE_A_OWNER_PHOTO_DIR = 'D:\AI_WORKSPACE\Projects\PoleznoProIrkutsk\owner-content-private\фото на сайт'
node --import tsx/esm scripts/phase-a-import-owner-media.mjs --rehearsal --expected-database polezno_editor_phase_b1_browser --import
```

Затем заполните базовые категории, страницы проекта и версий, тестовый контент и девять лицензированных городских фото командами ниже. Импорт фотографий штатный и идемпотентный; городские файлы сверяются с [манифестом источников и лицензий](./owner-content/licensed-city-media/manifest.json). Используйте отдельный пароль и локальный адрес `@example.test`.

```powershell
$env:PREVIEW_ADMIN_EMAIL = 'owner-preview@example.test'
$env:PREVIEW_ADMIN_PASSWORD = '<локальный пароль длиной не менее 16 символов>'
node --import tsx/esm scripts/prepare-passport-city-media.mjs
node --import tsx/esm scripts/seed-passport-preview.mjs --disposable
npm run build
npm run start -- --port 3334
```

3. Откройте `http://localhost:3334/passport-preview`, войдите в Payload и вернитесь к предпросмотру. В админке редактируются проект, версии паспорта, категории и партнёры. Владелец может читать существующие Places и выбирать их в связях, но не создавать или редактировать системные записи. Кнопка «Демонстрация» показывает явно обозначенные тестовые организации без вымышленных адресов и коммерческих предложений.

Лицензированные городские фото импортируются через Payload media/photos pipeline; атрибуция, автор, ссылка на источник и лицензия доступны в CMS и на страницах. Оптимизированные Wikimedia-файлы и манифест лицензий находятся в `docs/owner-content/licensed-city-media`; исходные пользовательские фото и тестовая база в Git не хранятся. Портреты Алёны остаются в авторских разделах и не выбираются для городского hero. Фотографии и данные локальной приёмки не переносятся на production. В текущей disposable-базе нет Place/Route записей; поэтому тест подтверждает поля и минимальные read-права, но не сохранение связи с конкретным Place. Не используйте общедоступное медиахранилище для конфиденциальных изображений.
