# Owner content staging (CONTENT.0)

## Что сюда попадает

- Контракты и шаблоны приёма материалов владельца
- Статус intake (что получено / чего не хватает)
- Machine-readable `pack.json` (staging, без публикации)
- Человекочитаемые черновики сущностей (экскурсия, маршрут, гид, отзывы, контакты, медиа)
- Отчёты validation / missing fields для менеджера

## Что сюда не попадает

- Fake-экскурсии, цены «из головы», выдуманные отзывы
- Секреты, `.env`, пароли, токены аналитики «как есть» без нужды
- Бинарные оригиналы клиента (фото/PDF/Word) — они живут в `owner-content-private/` (вне git)
- Production CMS / прямые записи в БД
- Публикация на полезнопроиркутск.рф (ASCII IDN: `xn--e1aediabqeeaegncqpq.xn--p1ai`)

## Как отмечать missing

В markdown-черновиках и в `pack.json`:

- пустое поле = **MISSING**
- «не знаем / уточнить» = **OWNER_CONFIRMATION_REQUIRED** или **AMBIGUOUS**
- не подставлять «разумное значение»

## Как отмечать owner-confirmed

- В `pack.json`: `ownerConfirmed: true` / `ownerConfirmedAt: ISO-date`
- Для отзывов: `permissionToPublish: true` + понятный `source`
- Для фото: `publicationRights: OWNER_CONFIRMED` или `CLIENT_PROVIDED`
- Юридические правила (отмена, возврат) — только после явного подтверждения владельца

## Как работать с media

1. Сырые файлы → `owner-content-private/raw/<packVersion>/`
2. Запись в `media-manifest.md` + элементы `media[]` в `pack.json`
3. Сохранять связь `originalFilename` → `normalizedFilename`
4. Не переименовывать оригинал без записи в манифест
5. Без подтверждённых прав — публикация блокируется

## Команды

```bash
npm run content:intake:validate
npm run content:intake:plan
npm run content:intake:report
npm run test:content-intake
```

Все команды — **dry-run**, без записи в CMS/DB.

Для разрешённой локальной проверки Phase A доступен отдельный seed:

```bash
npm run seed:phase-a
```

Он создаёт только черновики экскурсий и допускает только localhost DB с именем
`polezno_editor_phase_a_test*`. Повторный запуск пропускает уже созданные
`ownerContentId`; существующие slug-конфликты останавливают импорт. Тарифы
помечены неподтверждёнными, а публикация блокируется до отметки владельца.
Этот seed не входит в CONTENT.0 и не записывает данные в production.

Production content ingestion is a separate guarded operation. It requires the exact production hostname/database, built SHA, approved content manifest, explicit authorization flag, and fresh backup ID. It defaults to dry-run; `--apply` creates only missing drafts and never updates an existing document. The separate approved publisher validates source fields and tariff variants before publishing.

## Переход к CONTENT.1

Разрешён только если:

1. Owner pack получен (`packVersion` задан)
2. Validation пройдена, blockers закрыты
3. Media rights решены
4. Minimum launch pack ready
5. Dry-run plan просмотрен
6. Есть явное разрешение на ingest

CONTENT.0 **не** начинает ingest.
