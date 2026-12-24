# ADR-ADMIN-001. Городской scope и единая PWA

**Дата:** 24.12.2026. **Статус:** согласовано владельцем на уровне архитектурного решения; реализация второго города не начата. Связано с Master Roadmap v1.6, ADMIN_EVOLUTION_SPEC §16–17 (A0/E1), PWA_EVOLUTION_SPEC.
**Решение на текущем этапе:** существующий Иркутск, общие продуктовые контракты. Никаких новых доменов, таблиц tenants, городского переключателя, миграций/перепубликаций ради ADR.

## Решение: три отдельные границы

| Слой | Первый этап / будущая сеть |
|---|---|
| Публичные сайты | Каждый город имеет собственный публичный домен, локальную идентичность, SEO, sitemap/robots и собственный контент. Сейчас только существующий «Полезно про Иркутск». Не вводим /irkutsk prefix, не меняем текущие canonical, не переводим Иркутск на другой домен. Домены других городов ещё не выбраны/не зарегистрированы. |
| Backend и административная платформа | Единый продуктовый backend и единая админка. В будущем доступ к локальным данным определяется server-verified StaffMembership + CityContext, центральная роль отдельно. Локальная роль куратора Иркутска не управляет другими городами. Центральный владелец продукта — Алёна Ямщикова; см. [уточнение ADR-PRODUCT-002](ADR_PRODUCT_002_IDENTITY_ROLES_CALENDAR.md). Решение не разрешает доступ к CRM другого города. |
| PWA путешественника | Одна общая PWA с одним постоянным HTTPS origin, стабильным manifest.id, одной установкой и Service Worker scope. Городской контекст внутри приложения, а не разные установки/manifest на каждом публичном домене. Пока только «Мой Иркутск», без переключателя. В будущем явно выбранный пользователем город отражается в тексте интерфейса «Моя Москва», «Мой Новосибирск», «Мой Красноярск», и т.п. Название на рабочем экране ОС/установленный manifest не обещаем динамически менять. |

Один origin PWA не означает вынести публикации, admin, CRM и preview в общий offline scope. Service worker принадлежит только PWA origin и безопасному scope; private/session/admin endpoints не кэшируются. Публичные сайты городов не делят localStorage, SW, cookies через домены. После явного перехода из публичной карточки PWA получает валидированный cityId + stable ref, не private token / клиентский текст; PWA открывает canonical URL исходного city website как внешнюю навигацию при необходимости. Public catalog предоставляет только опубликованные scoped DTO. Общий backend реализует origin allowlist, защищённые CORS/CSRF правила; не wildcard с credentials и не cookie-sharing across unrelated domains. Не принимать Host/городской параметр от клиента как authority; конфигурация доверенных публичных origins/hosts на сервере.

## Действующий /my и риск переноса origin

Сейчас /my находится на иркутском public origin, guest-сохранения в localStorage (lib/traveler/guest.ts, ключ irkportal:guest-saved:v1, kind/id, максимум 120). История не синхронизируется с сервером. Отдельный постоянный PWA origin **не может читать localStorage Иркутска** по правилам same-origin. До первого выпуска установочного shell F1 принимаем отдельный gate выбора постоянного origin; если он отличается от текущего, сначала согласуем без потерь guest transfer:

1. Старый /my остаётся доступен, сохранения не очищаются по таймеру или редиректу.
2. Явный перенос по выбору пользователя: минимальный список допустимых public refs (город irkutsk закреплён серверно) через согласованный export/import либо серверную sync только после отдельного consent/auth. Не PII, контакты, cookies, session secrets или подробная история устройства. Не передавать приватное через URL/referrer/аналитику.
3. Новый origin валидирует schema, city, stable refs, дедупликацию, лимиты; показывает count accepted/unavailable, подтверждение пользователю. Исходный список не удаляем автоматически, повтор import идемпотентен.
4. До gate обязательны browser-mode и installed-mode offline/online проверки, реальный перенос guest fixtures, запрет подмены города и cross-origin доступа. Если gate не пройден, первый shell не выпускаем и оставляем рабочий /my.

ADR не регистрирует новый домен, не переносит guest данные и не запускает F1.

## CityContext сегодня и позже

Сегодня в новых reusable модулях архитектурно предусмотрен сервисный контекст Иркутска: stable key irkutsk, timezone Asia/Irkutsk, locale ru, согласованная локальная конфигурация/название, server-derived. Текущие records/URLs/global settings не меняем. Нет поля cityId в каждом существующем документе прежде реальной миграции, нет auto tenant detection. Central guides/templates/quality policies network-level; place/route/article/event/passport/local media usage/partner/lead/offer/revenue/report city-local; visitor account впоследствии может хранить собственные refs разных городов, но это не даёт staff доступ к пользователям другого города.
При втором городе: explicit Cities (id, slug, displayName, approved public host + timezone/locale, enabled), StaffMembership (actor, city, role/caps, state), NetworkPolicy, scoped CitySettings/public-headings adapter. Additive migration nullable scope→backfill Irkutsk по проверенному inventory incl drafts/versions/relations, scoped indices/unique(cityId,slug), not-null & consistency, city-local projection. Shared данные помечаются явно; не дублировать факты без необходимости. Не менять существующие stable IDs Иркутска. API/middleware/database checks различают public city mapping и private staff authorization. Центральная аналитика - агрегаты без PII по умолчанию. Скоуп каждого export/cache/search/preview/media/job/revalidation key, а не глобальный slug.
Центральная команда отвечает за стандарты, инфраструктуру, проверку прав и повторяемое подключение. Локальный куратор за реальные данные и редакционные решения, свой CRM и партнёров; роль гида/оператора ограничивается назначенными кейсами. Подключение только по подтверждённому соглашению/ответственному человеку и QA.
Прежде второго города нужен synthetic two-city isolation suite (same slug, ID guessing, list/query/count/relation versions, media, export, cache, jobs, role revoke / cross-city analytics, public/guest PWA links, safe import). Любая утечка или нарушение current Irkutsk URL = блокер. Архитектуру storage (одна БД с обязательным scope/constraints или отдельно из-за требований) выбрать перед пилотом по безопасности, стоимости поддержки и соглашениям; до этого не строить multi-tenant платформу.

## Почему не альтернативы

- Единый публичный домен с принудительным /city/... не отражает утверждённые самостоятельные сайты и рискует нарушить действующий SEO/бренд.
- Раздельные приложения и manifest по доменам ведут к отдельным install/storage/SW и непредсказуемой потере сохранений; отвергнуто.
- Полная multi-tenant миграция сейчас увеличивает стоимость, поверхности доступа и риск действующего Иркутска без второго согласованного куратора; отложена.

## Приёмка ADR

A0: baseline не затронут, архитектурное решение письменно согласовано, документы и зависимости не противоречат. До F1: выбрать стабильный origin или утвердить безопасный перенос гостевых данных; никакой смены origin молча. До E1 real onboarding: synthetic scope test, подтверждённые local owner, качество и операционный pilot Иркутска, backup restore/recovery, actual public domain/SEO mapping и отдельный sign-off.
