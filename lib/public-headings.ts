import { formatRussianText } from "./typography/russian";

export const PUBLIC_HEADING_GROUPS = {
  "home": "Главная",
  "passport": "Паспорт путешественника",
  "explore": "Исследовать Иркутск",
  "walks": "Маршруты и экскурсии",
  "events": "Мероприятия",
  "discover": "Для гостей и иркутян",
  "business": "Для бизнеса",
  "about": "О проекте и гиды",
  "photos": "Фотоархив",
  "souvenirs": "Сувениры и мастера",
  "postcards": "AR-открытки",
  "contact": "Контакты и предложения",
  "places": "Городские места",
  "privacy": "Политика данных",
  "shared": "Общие блоки"
} as const;
type HeadingGroup = keyof typeof PUBLIC_HEADING_GROUPS;
type HeadingRole = "heading" | "subtitle" | "eyebrow";

export type PublicHeadingDefinition = {
  key: string; group: HeadingGroup; role: HeadingRole; default: string;
  label: string; source?: string; scope?: string;
};
/** Stable keys identify explicit public copy slots. This is not a DOM substitution table. */
export const PUBLIC_HEADINGS = [
  {
    "key": "about_guides_01",
    "group": "about",
    "role": "heading",
    "default": "Наши гиды",
    "label": "Заголовок · Наши гиды",
    "source": "app/(site)/about/guides/page.tsx"
  },
  {
    "key": "about_about_01",
    "group": "about",
    "role": "eyebrow",
    "default": "Манифест",
    "label": "Надзаголовок · Манифест",
    "source": "app/(site)/about/page.tsx"
  },
  {
    "key": "about_about_02",
    "group": "about",
    "role": "heading",
    "default": "Наши ценности",
    "label": "Заголовок · Наши ценности",
    "source": "app/(site)/about/page.tsx"
  },
  {
    "key": "about_about_03",
    "group": "about",
    "role": "eyebrow",
    "default": "От автора",
    "label": "Надзаголовок · От автора",
    "source": "app/(site)/about/page.tsx"
  },
  {
    "key": "about_about_04",
    "group": "about",
    "role": "heading",
    "default": "Материалы, с которых можно начать",
    "label": "Заголовок · Материалы, с которых можно начать",
    "source": "app/(site)/about/page.tsx"
  },
  {
    "key": "postcards_slug_01",
    "group": "postcards",
    "role": "heading",
    "default": "Вопрос по открытке?",
    "label": "Заголовок · Вопрос по открытке?",
    "source": "app/(site)/ar-postcards/[slug]/page.tsx"
  },
  {
    "key": "postcards_arpostcards_01",
    "group": "postcards",
    "role": "heading",
    "default": "Как это работает",
    "label": "Заголовок · Как это работает",
    "source": "app/(site)/ar-postcards/page.tsx"
  },
  {
    "key": "postcards_arpostcards_02",
    "group": "postcards",
    "role": "subtitle",
    "default": "Четыре шага от бумажной открытки до прогулки по городу.",
    "label": "Подзаголовок · Четыре шага от бумажной открытки до прогулки по городу.",
    "source": "app/(site)/ar-postcards/page.tsx"
  },
  {
    "key": "postcards_arpostcards_03",
    "group": "postcards",
    "role": "heading",
    "default": "Каталог оживших открыток",
    "label": "Заголовок · Каталог оживших открыток",
    "source": "app/(site)/ar-postcards/page.tsx"
  },
  {
    "key": "postcards_arpostcards_04",
    "group": "postcards",
    "role": "subtitle",
    "default": "Каждая открытка - отдельная страница с эффектом и связями с городом.",
    "label": "Подзаголовок · Каждая открытка - отдельная страница с эффектом и связями с городом.",
    "source": "app/(site)/ar-postcards/page.tsx"
  },
  {
    "key": "postcards_arpostcards_05",
    "group": "postcards",
    "role": "heading",
    "default": "Куда ведут открытки",
    "label": "Заголовок · Куда ведут открытки",
    "source": "app/(site)/ar-postcards/page.tsx"
  },
  {
    "key": "postcards_arpostcards_06",
    "group": "postcards",
    "role": "heading",
    "default": "Написать о направлении",
    "label": "Заголовок · Написать о направлении",
    "source": "app/(site)/ar-postcards/page.tsx"
  },
  {
    "key": "postcards_arpostcards_07",
    "group": "postcards",
    "role": "subtitle",
    "default": "Напишите нам, чтобы узнать больше об открытках и историях города.",
    "label": "Подзаголовок · Напишите нам, чтобы узнать больше об открытках и историях города.",
    "source": "app/(site)/ar-postcards/page.tsx"
  },
  {
    "key": "postcards_arpostcards_08",
    "group": "postcards",
    "role": "heading",
    "default": "Частые вопросы",
    "label": "Заголовок · Частые вопросы",
    "source": "app/(site)/ar-postcards/page.tsx"
  },
  {
    "key": "postcards_arpostcards_09",
    "group": "postcards",
    "role": "heading",
    "default": "Откройте Иркутск с открытки",
    "label": "Заголовок · Откройте Иркутск с открытки",
    "source": "app/(site)/ar-postcards/page.tsx"
  },
  {
    "key": "postcards_arpostcards_10",
    "group": "postcards",
    "role": "subtitle",
    "default": "Выберите сюжет в каталоге или загляните в раздел сувениров.",
    "label": "Подзаголовок · Выберите сюжет в каталоге или загляните в раздел сувениров.",
    "source": "app/(site)/ar-postcards/page.tsx"
  },
  {
    "key": "contact_contact_01",
    "group": "contact",
    "role": "eyebrow",
    "default": "Способы связи",
    "label": "Надзаголовок · Способы связи",
    "source": "app/(site)/contact/page.tsx"
  },
  {
    "key": "contact_contact_02",
    "group": "contact",
    "role": "heading",
    "default": "С чем можно обратиться",
    "label": "Заголовок · С чем можно обратиться",
    "source": "app/(site)/contact/page.tsx"
  },
  {
    "key": "discover_audience_01",
    "group": "discover",
    "role": "eyebrow",
    "default": "Для иркутян",
    "label": "Надзаголовок · Для иркутян",
    "source": "app/(site)/discover/[audience]/page.tsx"
  },
  {
    "key": "discover_audience_02",
    "group": "discover",
    "role": "eyebrow",
    "default": "Для гостей города",
    "label": "Надзаголовок · Для гостей города",
    "source": "app/(site)/discover/[audience]/page.tsx"
  },
  {
    "key": "discover_audience_03",
    "group": "discover",
    "role": "heading",
    "default": "Подборка Алёны",
    "label": "Заголовок · Подборка Алёны",
    "source": "app/(site)/discover/[audience]/page.tsx"
  },
  {
    "key": "discover_audience_04",
    "group": "discover",
    "role": "heading",
    "default": "Истории знакомых улиц",
    "label": "Заголовок · Истории знакомых улиц",
    "source": "app/(site)/discover/[audience]/page.tsx"
  },
  {
    "key": "discover_audience_05",
    "group": "discover",
    "role": "heading",
    "default": "Достопримечательности",
    "label": "Заголовок · Достопримечательности",
    "source": "app/(site)/discover/[audience]/page.tsx"
  },
  {
    "key": "events_slug_01",
    "group": "events",
    "role": "heading",
    "default": "По теме события",
    "label": "Заголовок · По теме события",
    "source": "app/(site)/events/[slug]/page.tsx"
  },
  {
    "key": "events_title",
    "group": "events",
    "role": "heading",
    "default": "Что происходит в городе",
    "label": "Заголовок · Что происходит в городе",
    "source": "app/(site)/events/page.tsx"
  },
  {
    "key": "events_events_01",
    "group": "events",
    "role": "heading",
    "default": "Ближайшие события пока не опубликованы",
    "label": "Заголовок · Ближайшие события пока не опубликованы",
    "source": "app/(site)/events/page.tsx"
  },
  {
    "key": "events_events_02",
    "group": "events",
    "role": "subtitle",
    "default": "Следите за анонсами в каналах проекта. Для своего события отправьте отдельный запрос.",
    "label": "Подзаголовок · Следите за анонсами в каналах проекта. Для своего события отправьте отдельный запр",
    "source": "app/(site)/events/page.tsx"
  },
  {
    "key": "events_events_03",
    "group": "events",
    "role": "subtitle",
    "default": "Можно предложить событие или уточнить возможность индивидуальной встречи.",
    "label": "Подзаголовок · Можно предложить событие или уточнить возможность индивидуальной встречи.",
    "source": "app/(site)/events/page.tsx"
  },
  {
    "key": "events_events_04",
    "group": "events",
    "role": "heading",
    "default": "Ближайшие",
    "label": "Заголовок · Ближайшие",
    "source": "app/(site)/events/page.tsx"
  },
  {
    "key": "events_events_05",
    "group": "events",
    "role": "heading",
    "default": "Прошедшие",
    "label": "Заголовок · Прошедшие",
    "source": "app/(site)/events/page.tsx"
  },
  {
    "key": "walks_slug_01",
    "group": "walks",
    "role": "heading",
    "default": "Включено",
    "label": "Заголовок · Включено",
    "source": "app/(site)/excursions/[slug]/page.tsx"
  },
  {
    "key": "walks_slug_02",
    "group": "walks",
    "role": "heading",
    "default": "Не включено",
    "label": "Заголовок · Не включено",
    "source": "app/(site)/excursions/[slug]/page.tsx"
  },
  {
    "key": "explore_slug_01",
    "group": "explore",
    "role": "eyebrow",
    "default": "Исследовать Иркутск",
    "label": "Надзаголовок · Исследовать Иркутск",
    "source": "app/(site)/explore/[slug]/page.tsx"
  },
  {
    "key": "explore_explore_01",
    "group": "explore",
    "role": "eyebrow",
    "default": "База знаний",
    "label": "Надзаголовок · База знаний",
    "source": "app/(site)/explore/page.tsx"
  },
  {
    "key": "explore_explore_02",
    "group": "explore",
    "role": "heading",
    "default": "Избранные материалы",
    "label": "Заголовок · Избранные материалы",
    "source": "app/(site)/explore/page.tsx"
  },
  {
    "key": "photos_submit_01",
    "group": "photos",
    "role": "heading",
    "default": "Предложить фото",
    "label": "Заголовок · Предложить фото",
    "source": "app/(site)/explore/photos/submit/page.tsx"
  },
  {
    "key": "photos_submit_02",
    "group": "photos",
    "role": "subtitle",
    "default": "Фотоархив собирает визуальную память города. Заполните форму - после проверки администратор может опубликовать снимок с указанием авторства.",
    "label": "Подзаголовок · Фотоархив собирает визуальную память города. Заполните форму - после проверки адми",
    "source": "app/(site)/explore/photos/submit/page.tsx"
  },
  {
    "key": "passport_passport_01",
    "group": "passport",
    "role": "eyebrow",
    "default": "Новый проект «Полезно про Иркутск»",
    "label": "Надзаголовок · Новый проект «Полезно про Иркутск»",
    "source": "app/(site)/passport/page.tsx"
  },
  {
    "key": "passport_passport_02",
    "group": "passport",
    "role": "subtitle",
    "default": "Физический паспорт соединит прогулки по Иркутску с цифровым городским путеводителем. Сейчас готовятся материалы, а правила и условия приобретения уточняются.",
    "label": "Подзаголовок · Физический паспорт соединит прогулки по Иркутску с цифровым городским путеводителе",
    "source": "app/(site)/passport/page.tsx"
  },
  {
    "key": "places_slug_01",
    "group": "places",
    "role": "heading",
    "default": "Продолжить знакомство",
    "label": "Заголовок · Продолжить знакомство",
    "source": "app/(site)/places/[slug]/page.tsx"
  },
  {
    "key": "privacy_privacy_01",
    "group": "privacy",
    "role": "heading",
    "default": "Политика обработки персональных данных",
    "label": "Заголовок · Политика обработки персональных данных",
    "source": "app/(site)/privacy/page.tsx"
  },
  {
    "key": "privacy_privacy_02",
    "group": "privacy",
    "role": "heading",
    "default": "Какие данные мы можем получить",
    "label": "Заголовок · Какие данные мы можем получить",
    "source": "app/(site)/privacy/page.tsx"
  },
  {
    "key": "privacy_privacy_03",
    "group": "privacy",
    "role": "subtitle",
    "default": "Имя, контакт для связи (телефон, email, мессенджер), текст сообщения и технические данные о странице, с которой отправлена заявка (URL, источник перехода, UTM-метки).",
    "label": "Подзаголовок · Имя, контакт для связи (телефон, email, мессенджер), текст сообщения и технические",
    "source": "app/(site)/privacy/page.tsx"
  },
  {
    "key": "privacy_privacy_04",
    "group": "privacy",
    "role": "heading",
    "default": "Зачем мы их используем",
    "label": "Заголовок · Зачем мы их используем",
    "source": "app/(site)/privacy/page.tsx"
  },
  {
    "key": "privacy_privacy_05",
    "group": "privacy",
    "role": "subtitle",
    "default": "Чтобы ответить на ваш запрос, подготовить маршрут, программу, уточнить заказ или обработать предложение для фотоархива. Данные не используются для массовых рассылок без отдельного согласия.",
    "label": "Подзаголовок · Чтобы ответить на ваш запрос, подготовить маршрут, программу, уточнить заказ или о",
    "source": "app/(site)/privacy/page.tsx"
  },
  {
    "key": "privacy_privacy_06",
    "group": "privacy",
    "role": "heading",
    "default": "Хранение и доступ",
    "label": "Заголовок · Хранение и доступ",
    "source": "app/(site)/privacy/page.tsx"
  },
  {
    "key": "privacy_privacy_07",
    "group": "privacy",
    "role": "subtitle",
    "default": "Заявки сохраняются в защищённой админ-панели сайта. Доступ имеют только уполномоченные лица проекта. Мы не передаём данные третьим лицам без законных оснований.",
    "label": "Подзаголовок · Заявки сохраняются в защищённой админ-панели сайта. Доступ имеют только уполномоче",
    "source": "app/(site)/privacy/page.tsx"
  },
  {
    "key": "privacy_privacy_08",
    "group": "privacy",
    "role": "heading",
    "default": "Аналитика посещений",
    "label": "Заголовок · Аналитика посещений",
    "source": "app/(site)/privacy/page.tsx"
  },
  {
    "key": "privacy_privacy_09",
    "group": "privacy",
    "role": "subtitle",
    "default": "При вашем согласии сайт использует Яндекс Метрику для измерения посещений и действий. Данные, которые вы вводите в формы, в аналитику не передаются. Вы можете изменить выбор в",
    "label": "Подзаголовок · При вашем согласии сайт использует Яндекс Метрику для измерения посещений и действ",
    "source": "app/(site)/privacy/page.tsx"
  },
  {
    "key": "privacy_privacy_10",
    "group": "privacy",
    "role": "heading",
    "default": "Ваши права",
    "label": "Заголовок · Ваши права",
    "source": "app/(site)/privacy/page.tsx"
  },
  {
    "key": "privacy_privacy_11",
    "group": "privacy",
    "role": "subtitle",
    "default": "Вы можете запросить уточнение, обновление или удаление своих данных, написав на контактный email, указанный на странице",
    "label": "Подзаголовок · Вы можете запросить уточнение, обновление или удаление своих данных, написав на ко",
    "source": "app/(site)/privacy/page.tsx"
  },
  {
    "key": "souvenirs_slug_01",
    "group": "souvenirs",
    "role": "heading",
    "default": "О мастере",
    "label": "Заголовок · О мастере",
    "source": "app/(site)/souvenirs/makers/[slug]/page.tsx"
  },
  {
    "key": "souvenirs_slug_02",
    "group": "souvenirs",
    "role": "heading",
    "default": "Товары в каталоге",
    "label": "Заголовок · Товары в каталоге",
    "source": "app/(site)/souvenirs/makers/[slug]/page.tsx"
  },
  {
    "key": "souvenirs_souvenirs_01",
    "group": "souvenirs",
    "role": "heading",
    "default": "Память об Иркутске - не из сувенирной лавки",
    "label": "Заголовок · Память об Иркутске - не из сувенирной лавки",
    "source": "app/(site)/souvenirs/page.tsx"
  },
  {
    "key": "souvenirs_souvenirs_02",
    "group": "souvenirs",
    "role": "subtitle",
    "default": "Вещи о городе, созданные проектом и иркутскими мастерами.",
    "label": "Подзаголовок · Вещи о городе, созданные проектом и иркутскими мастерами.",
    "source": "app/(site)/souvenirs/page.tsx"
  },
  {
    "key": "souvenirs_souvenirs_03",
    "group": "souvenirs",
    "role": "heading",
    "default": "Два направления",
    "label": "Заголовок · Два направления",
    "source": "app/(site)/souvenirs/page.tsx"
  },
  {
    "key": "souvenirs_souvenirs_04",
    "group": "souvenirs",
    "role": "heading",
    "default": "Мерч и издания «Полезно про Иркутск»",
    "label": "Заголовок · Мерч и издания «Полезно про Иркутск»",
    "source": "app/(site)/souvenirs/page.tsx"
  },
  {
    "key": "souvenirs_souvenirs_05",
    "group": "souvenirs",
    "role": "subtitle",
    "default": "Карты маршрутов, открытки без штампов, постеры деревянного Иркутска и мини-гиды - то, что мы делаем сами, в связке с маршрутами и материалами проекта.",
    "label": "Подзаголовок · Карты маршрутов, открытки без штампов, постеры деревянного Иркутска и мини-гиды - ",
    "source": "app/(site)/souvenirs/page.tsx"
  },
  {
    "key": "souvenirs_souvenirs_06",
    "group": "souvenirs",
    "role": "heading",
    "default": "Местные мастера",
    "label": "Заголовок · Местные мастера",
    "source": "app/(site)/souvenirs/page.tsx"
  },
  {
    "key": "souvenirs_souvenirs_07",
    "group": "souvenirs",
    "role": "subtitle",
    "default": "Керамика, печать, текстиль и другие вещи с иркутским характером - от людей, которые живут здесь и делают руками.",
    "label": "Подзаголовок · Керамика, печать, текстиль и другие вещи с иркутским характером - от людей, которы",
    "source": "app/(site)/souvenirs/page.tsx"
  },
  {
    "key": "souvenirs_souvenirs_08",
    "group": "souvenirs",
    "role": "heading",
    "default": "Каталог",
    "label": "Заголовок · Каталог",
    "source": "app/(site)/souvenirs/page.tsx"
  },
  {
    "key": "souvenirs_souvenirs_09",
    "group": "souvenirs",
    "role": "subtitle",
    "default": "Открытки, постеры, карты, мини-гиды и товары мастеров.",
    "label": "Подзаголовок · Открытки, постеры, карты, мини-гиды и товары мастеров.",
    "source": "app/(site)/souvenirs/page.tsx"
  },
  {
    "key": "souvenirs_souvenirs_10",
    "group": "souvenirs",
    "role": "heading",
    "default": "Мастера Иркутска",
    "label": "Заголовок · Мастера Иркутска",
    "source": "app/(site)/souvenirs/page.tsx"
  },
  {
    "key": "souvenirs_souvenirs_11",
    "group": "souvenirs",
    "role": "subtitle",
    "default": "Люди и мастерские, чьи работы можно заказать через заявку на сайте.",
    "label": "Подзаголовок · Люди и мастерские, чьи работы можно заказать через заявку на сайте.",
    "source": "app/(site)/souvenirs/page.tsx"
  },
  {
    "key": "souvenirs_souvenirs_12",
    "group": "souvenirs",
    "role": "heading",
    "default": "Как заказать",
    "label": "Заголовок · Как заказать",
    "source": "app/(site)/souvenirs/page.tsx"
  },
  {
    "key": "souvenirs_souvenirs_13",
    "group": "souvenirs",
    "role": "heading",
    "default": "Вы мастер из Иркутска?",
    "label": "Заголовок · Вы мастер из Иркутска?",
    "source": "app/(site)/souvenirs/page.tsx"
  },
  {
    "key": "souvenirs_souvenirs_14",
    "group": "souvenirs",
    "role": "subtitle",
    "default": "Размещение в каталоге - по заявке и модерации. Без регистрации продавца и комиссии маркетплейса на этом этапе.",
    "label": "Подзаголовок · Размещение в каталоге - по заявке и модерации. Без регистрации продавца и комиссии",
    "source": "app/(site)/souvenirs/page.tsx"
  },
  {
    "key": "souvenirs_souvenirs_15",
    "group": "souvenirs",
    "role": "heading",
    "default": "Связанные материалы",
    "label": "Заголовок · Связанные материалы",
    "source": "app/(site)/souvenirs/page.tsx"
  },
  {
    "key": "souvenirs_submitmaker_01",
    "group": "souvenirs",
    "role": "heading",
    "default": "Размещение в каталоге мастеров",
    "label": "Заголовок · Размещение в каталоге мастеров",
    "source": "app/(site)/souvenirs/submit-maker/page.tsx"
  },
  {
    "key": "souvenirs_submitmaker_02",
    "group": "souvenirs",
    "role": "subtitle",
    "default": "Каталог - для местных мастеров и мастерских с иркутским характером. Заполните форму: мы рассмотрим заявку и свяжемся с вами. Публикация - только после модерации.",
    "label": "Подзаголовок · Каталог - для местных мастеров и мастерских с иркутским характером. Заполните форм",
    "source": "app/(site)/souvenirs/submit-maker/page.tsx"
  },
  {
    "key": "souvenirs_success_01",
    "group": "souvenirs",
    "role": "heading",
    "default": "Спасибо за покупку",
    "label": "Заголовок · Спасибо за покупку",
    "source": "app/(site)/souvenirs/success/page.tsx"
  },
  {
    "key": "souvenirs_success_02",
    "group": "souvenirs",
    "role": "subtitle",
    "default": "Подтверждение придёт на вашу почту. Если это платный маршрут - PDF-файл и аудиогид будут в письме.",
    "label": "Подзаголовок · Подтверждение придёт на вашу почту. Если это платный маршрут - PDF-файл и аудиогид",
    "source": "app/(site)/souvenirs/success/page.tsx"
  },
  {
    "key": "business_hero_title",
    "group": "business",
    "role": "heading",
    "default": "Для бизнеса",
    "label": "Заголовок · Для бизнеса",
    "source": "components/business/business-page-content.tsx"
  },
  {
    "key": "business_businesspageco_01",
    "group": "business",
    "role": "subtitle",
    "default": "Программы для компаний, отелей, ресторанов и турпроектов в Иркутске - с авторским взглядом Алёны Ямщиковой и базой маршрутов «Полезно про Иркутск».",
    "label": "Подзаголовок · Программы для компаний, отелей, ресторанов и турпроектов в Иркутске - с авторским ",
    "source": "components/business/business-page-content.tsx"
  },
  {
    "key": "business_businesspageco_02",
    "group": "business",
    "role": "heading",
    "default": "История города в вашей программе",
    "label": "Заголовок · История города в вашей программе",
    "source": "components/business/business-page-content.tsx"
  },
  {
    "key": "business_businesspageco_03",
    "group": "business",
    "role": "heading",
    "default": "Пять направлений работы",
    "label": "Заголовок · Пять направлений работы",
    "source": "components/business/business-page-content.tsx"
  },
  {
    "key": "business_businesspageco_04",
    "group": "business",
    "role": "heading",
    "default": "С кем мы работаем",
    "label": "Заголовок · С кем мы работаем",
    "source": "components/business/business-page-content.tsx"
  },
  {
    "key": "business_businesspageco_05",
    "group": "business",
    "role": "heading",
    "default": "Что обычно приходят решать",
    "label": "Заголовок · Что обычно приходят решать",
    "source": "components/business/business-page-content.tsx"
  },
  {
    "key": "business_businesspageco_06",
    "group": "business",
    "role": "heading",
    "default": "Как проходит работа",
    "label": "Заголовок · Как проходит работа",
    "source": "components/business/business-page-content.tsx"
  },
  {
    "key": "business_businesspageco_07",
    "group": "business",
    "role": "heading",
    "default": "Почему с Алёной",
    "label": "Заголовок · Почему с Алёной",
    "source": "components/business/business-page-content.tsx"
  },
  {
    "key": "business_businesspageco_08",
    "group": "business",
    "role": "heading",
    "default": "Как можем подключиться",
    "label": "Заголовок · Как можем подключиться",
    "source": "components/business/business-page-content.tsx"
  },
  {
    "key": "business_businesspageco_09",
    "group": "business",
    "role": "heading",
    "default": "Корпоративные маршруты",
    "label": "Заголовок · Корпоративные маршруты",
    "source": "components/business/business-page-content.tsx"
  },
  {
    "key": "business_businesspageco_10",
    "group": "business",
    "role": "heading",
    "default": "Расскажите о задаче",
    "label": "Заголовок · Расскажите о задаче",
    "source": "components/business/business-page-content.tsx"
  },
  {
    "key": "business_businesspageco_11",
    "group": "business",
    "role": "subtitle",
    "default": "Опишите контекст - вернёмся с вопросами и предложением формата. Без обязательств на первом шаге.",
    "label": "Подзаголовок · Опишите контекст - вернёмся с вопросами и предложением формата. Без обязательств н",
    "source": "components/business/business-page-content.tsx"
  },
  {
    "key": "business_businesspageco_12",
    "group": "business",
    "role": "heading",
    "default": "Частые вопросы",
    "label": "Заголовок · Частые вопросы",
    "source": "components/business/business-page-content.tsx"
  },
  {
    "key": "business_businesspageco_13",
    "group": "business",
    "role": "heading",
    "default": "Полезное для бизнеса",
    "label": "Заголовок · Полезное для бизнеса",
    "source": "components/business/business-page-content.tsx"
  },
  {
    "key": "business_businesspageco_14",
    "group": "business",
    "role": "heading",
    "default": "Готовы обсудить проект?",
    "label": "Заголовок · Готовы обсудить проект?",
    "source": "components/business/business-page-content.tsx"
  },
  {
    "key": "business_businesspageco_15",
    "group": "business",
    "role": "subtitle",
    "default": "Оставьте заявку - или посмотрите маршруты, которые можно адаптировать под вашу аудиторию.",
    "label": "Подзаголовок · Оставьте заявку - или посмотрите маршруты, которые можно адаптировать под вашу ауд",
    "source": "components/business/business-page-content.tsx"
  },
  {
    "key": "explore_contentcontinu_01",
    "group": "explore",
    "role": "heading",
    "default": "Куда дальше",
    "label": "Заголовок · Куда дальше",
    "source": "components/cms/content-continue.tsx"
  },
  {
    "key": "explore_lexicalcontent_01",
    "group": "explore",
    "role": "eyebrow",
    "default": "В этой статье",
    "label": "Надзаголовок · В этой статье",
    "source": "components/cms/lexical-content.tsx"
  },
  {
    "key": "explore_relatedblocks_01",
    "group": "explore",
    "role": "heading",
    "default": "Связанный маршрут",
    "label": "Заголовок · Связанный маршрут",
    "source": "components/cms/related-blocks.tsx"
  },
  {
    "key": "explore_relatedblocks_02",
    "group": "explore",
    "role": "heading",
    "default": "Экскурсия по теме",
    "label": "Заголовок · Экскурсия по теме",
    "source": "components/cms/related-blocks.tsx"
  },
  {
    "key": "contact_contactctasect_01",
    "group": "contact",
    "role": "eyebrow",
    "default": "Способы связи",
    "label": "Надзаголовок · Способы связи",
    "source": "components/contact/contact-cta-section.tsx"
  },
  {
    "key": "explore_exploreroutesp_01",
    "group": "explore",
    "role": "heading",
    "default": "Прогулки по теме",
    "label": "Заголовок · Прогулки по теме",
    "source": "components/explore/explore-routes-preview.tsx"
  },
  {
    "key": "explore_exploresection_01",
    "group": "explore",
    "role": "heading",
    "default": "Фото Иркутска",
    "label": "Заголовок · Фото Иркутска",
    "source": "components/explore/explore-sections.tsx"
  },
  {
    "key": "explore_exploresection_02",
    "group": "explore",
    "role": "subtitle",
    "default": "Старые и современные снимки улиц, дворов и деталей города - с фильтрами по периоду и месту.",
    "label": "Подзаголовок · Старые и современные снимки улиц, дворов и деталей города - с фильтрами по периоду",
    "source": "components/explore/explore-sections.tsx"
  },
  {
    "key": "explore_exploresection_03",
    "group": "explore",
    "role": "subtitle",
    "default": "Можно предложить своё фото.",
    "label": "Подзаголовок · Можно предложить своё фото.",
    "source": "components/explore/explore-sections.tsx"
  },
  {
    "key": "explore_exploresection_04",
    "group": "explore",
    "role": "heading",
    "default": "Хотите увидеть город с гидом?",
    "label": "Заголовок · Хотите увидеть город с гидом?",
    "source": "components/explore/explore-sections.tsx"
  },
  {
    "key": "explore_exploresection_05",
    "group": "explore",
    "role": "subtitle",
    "default": "Подберём маршрут, экскурсию или программу под ваш визит - без туристических штампов.",
    "label": "Подзаголовок · Подберём маршрут, экскурсию или программу под ваш визит - без туристических штампо",
    "source": "components/explore/explore-sections.tsx"
  },
  {
    "key": "home_hero_eyebrow",
    "group": "home",
    "role": "eyebrow",
    "default": "Авторский навигатор по городу",
    "label": "Надзаголовок · Авторский навигатор по городу",
    "source": "components/home/soft-heritage-home.tsx"
  },
  {
    "key": "home_hero_title",
    "group": "home",
    "role": "heading",
    "default": "Здесь про любовь к Иркутску",
    "label": "Заголовок · Здесь про любовь к Иркутску",
    "source": "components/home/soft-heritage-home.tsx"
  },
  {
    "key": "home_hero_subtitle",
    "group": "home",
    "role": "subtitle",
    "default": "Откройте город через судьбы людей, архитектуру, забытые истории и авторские экскурсии. Увидьте Иркутск, который не раскрывают обычные путеводители.",
    "label": "Подзаголовок · Откройте город через судьбы людей, архитектуру, забытые истории и авторские экскур",
    "source": "components/home/soft-heritage-home.tsx"
  },
  {
    "key": "home_scenario_heading",
    "group": "home",
    "role": "heading",
    "default": "Что вы хотите сделать?",
    "label": "Заголовок · Что вы хотите сделать?",
    "source": "components/home/soft-heritage-home.tsx"
  },
  {
    "key": "home_editorial_heading",
    "group": "home",
    "role": "heading",
    "default": "Город стоит того, чтобы узнать его ближе",
    "label": "Заголовок · Город стоит того, чтобы узнать его ближе",
    "source": "components/home/soft-heritage-home.tsx"
  },
  {
    "key": "home_photo_heading",
    "group": "home",
    "role": "heading",
    "default": "Фото Иркутска",
    "label": "Заголовок · Фото Иркутска",
    "source": "components/home/soft-heritage-home.tsx"
  },
  {
    "key": "home_softheritageho_01",
    "group": "home",
    "role": "subtitle",
    "default": "Городские виды, детали фасадов и люди Иркутска.",
    "label": "Подзаголовок · Городские виды, детали фасадов и люди Иркутска.",
    "source": "components/home/soft-heritage-home.tsx"
  },
  {
    "key": "home_passport_heading",
    "group": "home",
    "role": "heading",
    "default": "Паспорт путешественника",
    "label": "Заголовок · Паспорт путешественника",
    "source": "components/home/soft-heritage-home.tsx"
  },
  {
    "key": "home_final_heading",
    "group": "home",
    "role": "heading",
    "default": "Готовы гулять и узнавать город?",
    "label": "Заголовок · Готовы гулять и узнавать город?",
    "source": "components/home/soft-heritage-home.tsx"
  },
  {
    "key": "shared_footer_01",
    "group": "shared",
    "role": "heading",
    "default": "Связаться с Алёной",
    "label": "Заголовок · Связаться с Алёной",
    "source": "components/layout/footer.tsx"
  },
  {
    "key": "shared_footer_02",
    "group": "shared",
    "role": "heading",
    "default": "Читать о городе",
    "label": "Заголовок · Читать о городе",
    "source": "components/layout/footer.tsx"
  },
  {
    "key": "walks_routesidebar_01",
    "group": "walks",
    "role": "heading",
    "default": "Маршруты по Иркутску",
    "label": "Заголовок · Маршруты по Иркутску",
    "source": "components/map/route-sidebar.tsx"
  },
  {
    "key": "passport_passportexperi_01",
    "group": "passport",
    "role": "eyebrow",
    "default": "Авторский проект Алёны Ямщиковой · Иркутск",
    "label": "Надзаголовок · Авторский проект Алёны Ямщиковой · Иркутск",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_02",
    "group": "passport",
    "role": "eyebrow",
    "default": "01 / О проекте",
    "label": "Надзаголовок · 01 / О проекте",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_03",
    "group": "passport",
    "role": "heading",
    "default": "Город, который хочется узнавать",
    "label": "Заголовок · Город, который хочется узнавать",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_04",
    "group": "passport",
    "role": "subtitle",
    "default": "Физический паспорт задаёт повод выйти на прогулку, а цифровой путеводитель помогает заранее познакомиться с местами и городскими историями.",
    "label": "Подзаголовок · Физический паспорт задаёт повод выйти на прогулку, а цифровой путеводитель помогае",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_05",
    "group": "passport",
    "role": "eyebrow",
    "default": "02 / Выбор паспорта",
    "label": "Надзаголовок · 02 / Выбор паспорта",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_06",
    "group": "passport",
    "role": "heading",
    "default": "Путешествие начинается здесь",
    "label": "Заголовок · Путешествие начинается здесь",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_07",
    "group": "passport",
    "role": "subtitle",
    "default": "Выберите взрослую или детскую версию. Актуальные правила использования и отметок уточняйте у Алёны.",
    "label": "Подзаголовок · Выберите взрослую или детскую версию. Актуальные правила использования и отметок у",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_08",
    "group": "passport",
    "role": "eyebrow",
    "default": "Для взрослых",
    "label": "Надзаголовок · Для взрослых",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_09",
    "group": "passport",
    "role": "eyebrow",
    "default": "Для детей",
    "label": "Надзаголовок · Для детей",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_10",
    "group": "passport",
    "role": "heading",
    "default": "Как пользоваться паспортом",
    "label": "Заголовок · Как пользоваться паспортом",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_11",
    "group": "passport",
    "role": "eyebrow",
    "default": "Партнёры паспорта",
    "label": "Надзаголовок · Партнёры паспорта",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_12",
    "group": "passport",
    "role": "heading",
    "default": "Где поставить печать",
    "label": "Заголовок · Где поставить печать",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_13",
    "group": "passport",
    "role": "subtitle",
    "default": "Выберите точку, проверьте условия и возьмите физический паспорт с собой.",
    "label": "Подзаголовок · Выберите точку, проверьте условия и возьмите физический паспорт с собой.",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_14",
    "group": "passport",
    "role": "subtitle",
    "default": "Когда условия будут подтверждены, здесь появятся точки, где можно поставить печать.",
    "label": "Подзаголовок · Когда условия будут подтверждены, здесь появятся точки, где можно поставить печать",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_15",
    "group": "passport",
    "role": "heading",
    "default": "По этим условиям ничего не найдено",
    "label": "Заголовок · По этим условиям ничего не найдено",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_16",
    "group": "passport",
    "role": "heading",
    "default": "Список организаций пока не опубликован",
    "label": "Заголовок · Список организаций пока не опубликован",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_17",
    "group": "passport",
    "role": "subtitle",
    "default": "Попробуйте изменить запрос или сбросить фильтры.",
    "label": "Подзаголовок · Попробуйте изменить запрос или сбросить фильтры.",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_18",
    "group": "passport",
    "role": "subtitle",
    "default": "Уточните у Алёны, где можно поставить печать. Для городских площадок есть отдельная заявка на участие.",
    "label": "Подзаголовок · Уточните у Алёны, где можно поставить печать. Для городских площадок есть отдельна",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_19",
    "group": "passport",
    "role": "eyebrow",
    "default": "03 / Маршрут путешественника",
    "label": "Надзаголовок · 03 / Маршрут путешественника",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_20",
    "group": "passport",
    "role": "heading",
    "default": "В своём ритме, по городу",
    "label": "Заголовок · В своём ритме, по городу",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_21",
    "group": "passport",
    "role": "subtitle",
    "default": "Подборка мест и историй - для самостоятельного знакомства с городом. Обязательная последовательность прохождения не задаётся.",
    "label": "Подзаголовок · Подборка мест и историй - для самостоятельного знакомства с городом. Обязательная ",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_22",
    "group": "passport",
    "role": "heading",
    "default": "Места для знакомства с городом",
    "label": "Заголовок · Места для знакомства с городом",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_23",
    "group": "passport",
    "role": "eyebrow",
    "default": "05 / Исследовать Иркутск",
    "label": "Надзаголовок · 05 / Исследовать Иркутск",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_24",
    "group": "passport",
    "role": "heading",
    "default": "У каждого места есть история",
    "label": "Заголовок · У каждого места есть история",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_25",
    "group": "passport",
    "role": "subtitle",
    "default": "Здесь собраны опубликованные истории об Иркутске, связанные с местами и прогулками.",
    "label": "Подзаголовок · Здесь собраны опубликованные истории об Иркутске, связанные с местами и прогулками",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_26",
    "group": "passport",
    "role": "eyebrow",
    "default": "06 / Как приобрести",
    "label": "Надзаголовок · 06 / Как приобрести",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_27",
    "group": "passport",
    "role": "heading",
    "default": "О паспорте - у Алёны",
    "label": "Заголовок · О паспорте - у Алёны",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_28",
    "group": "passport",
    "role": "eyebrow",
    "default": "Сотрудничество",
    "label": "Надзаголовок · Сотрудничество",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_29",
    "group": "passport",
    "role": "heading",
    "default": "Для городских организаций",
    "label": "Заголовок · Для городских организаций",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_passportexperi_30",
    "group": "passport",
    "role": "subtitle",
    "default": "Представителям городских площадок можно связаться с Алёной, чтобы обсудить возможное участие.",
    "label": "Подзаголовок · Представителям городских площадок можно связаться с Алёной, чтобы обсудить возможн",
    "source": "components/passport/passport-experience.tsx"
  },
  {
    "key": "passport_press_heading",
    "group": "passport",
    "role": "heading",
    "default": "СМИ о нас",
    "label": "Заголовок · СМИ о нас",
    "source": "components/passport/passport-media.tsx"
  },
  {
    "key": "passport_passportmedia_01",
    "group": "passport",
    "role": "subtitle",
    "default": "О паспорте путешественника рассказывают городские и туристические издания",
    "label": "Подзаголовок · О паспорте путешественника рассказывают городские и туристические издания",
    "source": "components/passport/passport-media.tsx"
  },
  {
    "key": "photos_photodetailcli_01",
    "group": "photos",
    "role": "heading",
    "default": "Об изменениях",
    "label": "Заголовок · Об изменениях",
    "source": "components/photos/photo-detail-client.tsx"
  },
  {
    "key": "photos_photodetailcli_02",
    "group": "photos",
    "role": "heading",
    "default": "Описание",
    "label": "Заголовок · Описание",
    "source": "components/photos/photo-detail-client.tsx"
  },
  {
    "key": "photos_photodetailcli_03",
    "group": "photos",
    "role": "heading",
    "default": "Связанные материалы",
    "label": "Заголовок · Связанные материалы",
    "source": "components/photos/photo-detail-client.tsx"
  },
  {
    "key": "photos_photodetailcli_04",
    "group": "photos",
    "role": "heading",
    "default": "Похожие фото",
    "label": "Заголовок · Похожие фото",
    "source": "components/photos/photo-detail-client.tsx"
  },
  {
    "key": "photos_title",
    "group": "photos",
    "role": "heading",
    "default": "Фото Иркутска",
    "label": "Заголовок · Фото Иркутска",
    "source": "components/photos/photos-page-client.tsx"
  },
  {
    "key": "photos_photospageclie_01",
    "group": "photos",
    "role": "subtitle",
    "default": "Старые и современные фотографии города: улицы, фасады, дворы, детали и места, по которым можно увидеть, как менялся Иркутск.",
    "label": "Подзаголовок · Старые и современные фотографии города: улицы, фасады, дворы, детали и места, по к",
    "source": "components/photos/photos-page-client.tsx"
  },
  {
    "key": "photos_photospageclie_02",
    "group": "photos",
    "role": "heading",
    "default": "Хотите увидеть город вживую?",
    "label": "Заголовок · Хотите увидеть город вживую?",
    "source": "components/photos/photos-page-client.tsx"
  },
  {
    "key": "photos_photospageclie_03",
    "group": "photos",
    "role": "subtitle",
    "default": "Перейдите к материалам о городе или напишите - подберём прогулку.",
    "label": "Подзаголовок · Перейдите к материалам о городе или напишите - подберём прогулку.",
    "source": "components/photos/photos-page-client.tsx"
  },
  {
    "key": "walks_routectablock_01",
    "group": "walks",
    "role": "heading",
    "default": "Нужен маршрут под ваш день?",
    "label": "Заголовок · Нужен маршрут под ваш день?",
    "source": "components/routes/route-cta-block.tsx"
  },
  {
    "key": "walks_routectablock_02",
    "group": "walks",
    "role": "subtitle",
    "default": "Соберём программу: город, еда, Байкал - без шаблонных экскурсий.",
    "label": "Подзаголовок · Соберём программу: город, еда, Байкал - без шаблонных экскурсий.",
    "source": "components/routes/route-cta-block.tsx"
  },
  {
    "key": "walks_routedetailcli_01",
    "group": "walks",
    "role": "heading",
    "default": "Остановки маршрута",
    "label": "Заголовок · Остановки маршрута",
    "source": "components/routes/route-detail-client.tsx"
  },
  {
    "key": "walks_routedetailcli_02",
    "group": "walks",
    "role": "heading",
    "default": "Как можно пройти",
    "label": "Заголовок · Как можно пройти",
    "source": "components/routes/route-detail-client.tsx"
  },
  {
    "key": "walks_routedetailcli_03",
    "group": "walks",
    "role": "heading",
    "default": "Похожие маршруты",
    "label": "Заголовок · Похожие маршруты",
    "source": "components/routes/route-detail-client.tsx"
  },
  {
    "key": "walks_routespageclie_01",
    "group": "walks",
    "role": "eyebrow",
    "default": "Город пешком",
    "label": "Надзаголовок · Город пешком",
    "source": "components/routes/routes-page-client.tsx"
  },
  {
    "key": "walks_catalog_title",
    "group": "walks",
    "role": "heading",
    "default": "Маршруты по Иркутску",
    "label": "Заголовок · Маршруты по Иркутску",
    "source": "components/routes/routes-page-client.tsx"
  },
  {
    "key": "walks_routespageclie_02",
    "group": "walks",
    "role": "subtitle",
    "default": "Авторские прогулки с Алёной - чтобы увидеть архитектуру, истории и городские детали. Выберите самостоятельный формат или прогулку вместе с автором.",
    "label": "Подзаголовок · Авторские прогулки с Алёной - чтобы увидеть архитектуру, истории и городские детал",
    "source": "components/routes/routes-page-client.tsx"
  },
  {
    "key": "walks_routespageclie_03",
    "group": "walks",
    "role": "eyebrow",
    "default": "Авторские экскурсии",
    "label": "Надзаголовок · Авторские экскурсии",
    "source": "components/routes/routes-page-client.tsx"
  },
  {
    "key": "walks_routespageclie_04",
    "group": "walks",
    "role": "subtitle",
    "default": "Выберите самостоятельный маршрут или экскурсию с Алёной.",
    "label": "Подзаголовок · Выберите самостоятельный маршрут или экскурсию с Алёной.",
    "source": "components/routes/routes-page-client.tsx"
  },
  {
    "key": "walks_routespageclie_05",
    "group": "walks",
    "role": "eyebrow",
    "default": "С гидом",
    "label": "Надзаголовок · С гидом",
    "source": "components/routes/routes-page-client.tsx"
  },
  {
    "key": "walks_routespageclie_06",
    "group": "walks",
    "role": "heading",
    "default": "С Алёной",
    "label": "Заголовок · С Алёной",
    "source": "components/routes/routes-page-client.tsx"
  },
  {
    "key": "walks_routespageclie_07",
    "group": "walks",
    "role": "subtitle",
    "default": "Авторские экскурсии по городу, гастро-маршруты и программы для групп - без шаблонных «обзорок». Выберите формат или напишите, и соберём день под вас.",
    "label": "Подзаголовок · Авторские экскурсии по городу, гастро-маршруты и программы для групп - без шаблонн",
    "source": "components/routes/routes-page-client.tsx"
  },
  {
    "key": "explore_placelinks_01",
    "group": "explore",
    "role": "heading",
    "default": "Места в Иркутске",
    "label": "Заголовок · Места в Иркутске",
    "source": "components/sections/place-links.tsx"
  },
  {
    "key": "home_placespreview_01",
    "group": "home",
    "role": "heading",
    "default": "Достопримечательности",
    "label": "Заголовок · Достопримечательности",
    "source": "components/sections/places-preview.tsx"
  },
  {
    "key": "home_placespreview_02",
    "group": "home",
    "role": "subtitle",
    "default": "Иркутск раскрывается через места, архитектуру и связанные с ними истории.",
    "label": "Подзаголовок · Иркутск раскрывается через места, архитектуру и связанные с ними истории.",
    "source": "components/sections/places-preview.tsx"
  },
  {
    "key": "home_souvenirsprevi_01",
    "group": "home",
    "role": "heading",
    "default": "Иркутский мерч и сувениры",
    "label": "Заголовок · Иркутский мерч и сувениры",
    "source": "components/sections/souvenirs-preview.tsx"
  },
  {
    "key": "home_authorvisualbl_01",
    "group": "home",
    "role": "eyebrow",
    "default": "Кто показывает вам Иркутск",
    "label": "Надзаголовок · Кто показывает вам Иркутск",
    "source": "components/visual/author-visual-block.tsx"
  },
  {
    "key": "home_editorial_eyebrow",
    "group": "home",
    "role": "eyebrow",
    "default": "Исследовать",
    "label": "Надзаголовок · Исследовать"
  },
  {
    "key": "home_photos_eyebrow",
    "group": "home",
    "role": "eyebrow",
    "default": "Авторский фотоархив",
    "label": "Надзаголовок · Авторский фотоархив"
  },
  {
    "key": "home_passport_eyebrow",
    "group": "home",
    "role": "eyebrow",
    "default": "Путешествуйте в своём темпе",
    "label": "Надзаголовок · Путешествуйте в своём темпе"
  },
  {
    "key": "home_final_eyebrow",
    "group": "home",
    "role": "eyebrow",
    "default": "До встречи в городе",
    "label": "Надзаголовок · До встречи в городе"
  },
  {
    "key": "home_scenario_01_title",
    "group": "home",
    "role": "heading",
    "default": "Пойти на экскурсию",
    "label": "Заголовок · Пойти на экскурсию",
    "scope": "homeScenario"
  },
  {
    "key": "home_scenario_01_subtitle",
    "group": "home",
    "role": "subtitle",
    "default": "Авторские маршруты по городу",
    "label": "Подзаголовок · Авторские маршруты по городу",
    "scope": "homeScenario"
  },
  {
    "key": "home_scenario_02_title",
    "group": "home",
    "role": "heading",
    "default": "Посетить мероприятие",
    "label": "Заголовок · Посетить мероприятие",
    "scope": "homeScenario"
  },
  {
    "key": "home_scenario_02_subtitle",
    "group": "home",
    "role": "subtitle",
    "default": "Встречи и события об Иркутске",
    "label": "Подзаголовок · Встречи и события об Иркутске",
    "scope": "homeScenario"
  },
  {
    "key": "home_scenario_03_title",
    "group": "home",
    "role": "heading",
    "default": "Составить индивидуальную программу",
    "label": "Заголовок · Составить индивидуальную программу",
    "scope": "homeScenario"
  },
  {
    "key": "home_scenario_03_subtitle",
    "group": "home",
    "role": "subtitle",
    "default": "Город под ваш ритм и интерес",
    "label": "Подзаголовок · Город под ваш ритм и интерес",
    "scope": "homeScenario"
  },
  {
    "key": "home_scenario_04_title",
    "group": "home",
    "role": "heading",
    "default": "Пройти обучение",
    "label": "Заголовок · Пройти обучение",
    "scope": "homeScenario"
  },
  {
    "key": "home_scenario_04_subtitle",
    "group": "home",
    "role": "subtitle",
    "default": "Знание города как профессиональный инструмент",
    "label": "Подзаголовок · Знание города как профессиональный инструмент",
    "scope": "homeScenario"
  },
  {
    "key": "home_scenario_05_title",
    "group": "home",
    "role": "heading",
    "default": "Исследовать город",
    "label": "Заголовок · Исследовать город",
    "scope": "homeScenario"
  },
  {
    "key": "home_scenario_05_subtitle",
    "group": "home",
    "role": "subtitle",
    "default": "Истории, места и фотографии",
    "label": "Подзаголовок · Истории, места и фотографии",
    "scope": "homeScenario"
  },
  {
    "key": "home_scenario_06_title",
    "group": "home",
    "role": "heading",
    "default": "Паспорт путешественника",
    "label": "Заголовок · Паспорт путешественника",
    "scope": "homeScenario"
  },
  {
    "key": "home_scenario_06_subtitle",
    "group": "home",
    "role": "subtitle",
    "default": "Собирать Иркутск в собственном темпе",
    "label": "Подзаголовок · Собирать Иркутск в собственном темпе",
    "scope": "homeScenario"
  },
  {
    "key": "explore_page_title",
    "group": "explore",
    "role": "heading",
    "default": "Исследовать Иркутск",
    "label": "Заголовок · Исследовать Иркутск"
  },
  {
    "key": "explore_page_subtitle",
    "group": "explore",
    "role": "subtitle",
    "default": "История, места, маршруты и городские детали",
    "label": "Подзаголовок · История, места, маршруты и городские детали"
  },
  {
    "key": "explore_cat_history_title",
    "group": "explore",
    "role": "heading",
    "default": "История города",
    "label": "Заголовок · История города",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_history_subtitle",
    "group": "explore",
    "role": "subtitle",
    "default": "От казачьего острога до современного Иркутска",
    "label": "Подзаголовок · От казачьего острога до современного Иркутска",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_what_to_see_title",
    "group": "explore",
    "role": "heading",
    "default": "Что посмотреть",
    "label": "Заголовок · Что посмотреть",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_what_to_see_subtitle",
    "group": "explore",
    "role": "subtitle",
    "default": "Достопримечательности, музеи и обязательные места",
    "label": "Подзаголовок · Достопримечательности, музеи и обязательные места",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_where_to_walk_title",
    "group": "explore",
    "role": "heading",
    "default": "Где гулять",
    "label": "Заголовок · Где гулять",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_where_to_walk_subtitle",
    "group": "explore",
    "role": "subtitle",
    "default": "Набережные, парки и пешеходные маршруты",
    "label": "Подзаголовок · Набережные, парки и пешеходные маршруты",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_architecture_title",
    "group": "explore",
    "role": "heading",
    "default": "Архитектура",
    "label": "Заголовок · Архитектура",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_architecture_subtitle",
    "group": "explore",
    "role": "subtitle",
    "default": "Деревянное зодчество, модерн и советский конструктивизм",
    "label": "Подзаголовок · Деревянное зодчество, модерн и советский конструктивизм",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_streets_title",
    "group": "explore",
    "role": "heading",
    "default": "Улицы и районы",
    "label": "Заголовок · Улицы и районы",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_streets_subtitle",
    "group": "explore",
    "role": "subtitle",
    "default": "Кварталы, переулки и городская география",
    "label": "Подзаголовок · Кварталы, переулки и городская география",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_baikal_title",
    "group": "explore",
    "role": "heading",
    "default": "Байкал рядом",
    "label": "Заголовок · Байкал рядом",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_baikal_subtitle",
    "group": "explore",
    "role": "subtitle",
    "default": "Что и как смотреть на Байкале из Иркутска",
    "label": "Подзаголовок · Что и как смотреть на Байкале из Иркутска",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_winter_title",
    "group": "explore",
    "role": "heading",
    "default": "Зима",
    "label": "Заголовок · Зима",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_winter_subtitle",
    "group": "explore",
    "role": "subtitle",
    "default": "Иркутск и Байкал в холодное время года",
    "label": "Подзаголовок · Иркутск и Байкал в холодное время года",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_hidden_title",
    "group": "explore",
    "role": "heading",
    "default": "Неочевидные места",
    "label": "Заголовок · Неочевидные места",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_hidden_subtitle",
    "group": "explore",
    "role": "subtitle",
    "default": "Места, которые знают только местные",
    "label": "Подзаголовок · Места, которые знают только местные",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_locals_title",
    "group": "explore",
    "role": "heading",
    "default": "Для местных",
    "label": "Заголовок · Для местных",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_locals_subtitle",
    "group": "explore",
    "role": "subtitle",
    "default": "Город глазами тех, кто здесь живёт",
    "label": "Подзаголовок · Город глазами тех, кто здесь живёт",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_business_title",
    "group": "explore",
    "role": "heading",
    "default": "Для бизнеса",
    "label": "Заголовок · Для бизнеса",
    "scope": "exploreCategory"
  },
  {
    "key": "explore_cat_business_subtitle",
    "group": "explore",
    "role": "subtitle",
    "default": "Деловые визиты, делегации и корпоративные программы",
    "label": "Подзаголовок · Деловые визиты, делегации и корпоративные программы",
    "scope": "exploreCategory"
  },
  {
    "key": "discover_guest_title",
    "group": "discover",
    "role": "heading",
    "default": "Впервые в Иркутске",
    "label": "Заголовок · Впервые в Иркутске"
  },
  {
    "key": "discover_local_title",
    "group": "discover",
    "role": "heading",
    "default": "Выходные в знакомом городе",
    "label": "Заголовок · Выходные в знакомом городе"
  },
  {
    "key": "discover_local_intro",
    "group": "discover",
    "role": "subtitle",
    "default": "Посмотрите на привычные улицы через детали фасадов или выберите прогулку с Алёной. Что вам ближе сегодня?",
    "label": "Подзаголовок · Посмотрите на привычные улицы через детали фасадов или выберите прогулку с Алёной."
  },
  {
    "key": "discover_guest_intro",
    "group": "discover",
    "role": "subtitle",
    "default": "Начните с исторического центра. Выберите экскурсию по времени или откройте на карте место, до которого хочется дойти самостоятельно.",
    "label": "Подзаголовок · Начните с исторического центра. Выберите экскурсию по времени или откройте на карт"
  },
  {
    "key": "discover_local_tours",
    "group": "discover",
    "role": "heading",
    "default": "Необычные прогулки",
    "label": "Заголовок · Необычные прогулки"
  },
  {
    "key": "discover_guest_tours",
    "group": "discover",
    "role": "heading",
    "default": "С Алёной по городу",
    "label": "Заголовок · С Алёной по городу"
  },
  {
    "key": "discover_local_ideas",
    "group": "discover",
    "role": "heading",
    "default": "Ещё идеи для выходных",
    "label": "Заголовок · Ещё идеи для выходных"
  },
  {
    "key": "discover_guest_ideas",
    "group": "discover",
    "role": "heading",
    "default": "Что ещё успеть",
    "label": "Заголовок · Что ещё успеть"
  },
  {
    "key": "postcards_hero_title",
    "group": "postcards",
    "role": "heading",
    "default": "Ожившие открытки Иркутска",
    "label": "Заголовок · Ожившие открытки Иркутска"
  },
  {
    "key": "postcards_hero_subtitle",
    "group": "postcards",
    "role": "subtitle",
    "default": "Физическая открытка с QR-кодом - и цифровая история: видео, звук, маршруты и сувениры без туристических штампов.",
    "label": "Подзаголовок · Физическая открытка с QR-кодом - и цифровая история: видео, звук, маршруты и сувен"
  },
  {
    "key": "about_wooden_title",
    "group": "about",
    "role": "heading",
    "default": "Деревянный Иркутск",
    "label": "Заголовок · Деревянный Иркутск"
  },
  {
    "key": "about_wooden_subtitle",
    "group": "about",
    "role": "subtitle",
    "default": "Резные наличники, трамваи и дворы-проходняки - то, что редко попадает в открытки.",
    "label": "Подзаголовок · Резные наличники, трамваи и дворы-проходняки - то, что редко попадает в открытки."
  },
  {
    "key": "about_layers_title",
    "group": "about",
    "role": "heading",
    "default": "Слои истории",
    "label": "Заголовок · Слои истории"
  },
  {
    "key": "about_layers_subtitle",
    "group": "about",
    "role": "subtitle",
    "default": "Декабристы, советский авангард и современная жизнь - в одном городе, без упрощений.",
    "label": "Подзаголовок · Декабристы, советский авангард и современная жизнь - в одном городе, без упрощений"
  },
  {
    "key": "contact_chrome_01",
    "group": "contact",
    "role": "heading",
    "default": "Обсудить мероприятие",
    "label": "Заголовок · Обсудить мероприятие",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_02",
    "group": "contact",
    "role": "heading",
    "default": "Обсудить поездку на Байкал",
    "label": "Заголовок · Обсудить поездку на Байкал",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_03",
    "group": "contact",
    "role": "heading",
    "default": "Пройти с Алёной",
    "label": "Заголовок · Пройти с Алёной",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_04",
    "group": "contact",
    "role": "heading",
    "default": "Пройти этот маршрут с Алёной",
    "label": "Заголовок · Пройти этот маршрут с Алёной",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_05",
    "group": "contact",
    "role": "heading",
    "default": "Подобрать прогулку",
    "label": "Заголовок · Подобрать прогулку",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_06",
    "group": "contact",
    "role": "heading",
    "default": "Узнать о коллекции",
    "label": "Заголовок · Узнать о коллекции",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_07",
    "group": "contact",
    "role": "heading",
    "default": "Вопрос по открытке",
    "label": "Заголовок · Вопрос по открытке",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_08",
    "group": "contact",
    "role": "heading",
    "default": "Вопрос по кадру",
    "label": "Заголовок · Вопрос по кадру",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_09",
    "group": "contact",
    "role": "heading",
    "default": "Вопрос о городе",
    "label": "Заголовок · Вопрос о городе",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_10",
    "group": "contact",
    "role": "heading",
    "default": "Напишите Алёне",
    "label": "Заголовок · Напишите Алёне",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_11",
    "group": "contact",
    "role": "subtitle",
    "default": "Задайте вопрос о встрече или предложите событие в Иркутске.",
    "label": "Подзаголовок · Задайте вопрос о встрече или предложите событие в Иркутске.",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_12",
    "group": "contact",
    "role": "subtitle",
    "default": "Укажите удобные даты, сколько вас будет и что вы хотите увидеть. Алёна свяжется с вами, чтобы обсудить программу.",
    "label": "Подзаголовок · Укажите удобные даты, сколько вас будет и что вы хотите увидеть. Алёна свяжется с ",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_13",
    "group": "contact",
    "role": "subtitle",
    "default": "Оставьте имя и контакт - маршрут уже понятен из запроса. При желании уточните даты и компанию.",
    "label": "Подзаголовок · Оставьте имя и контакт - маршрут уже понятен из запроса. При желании уточните даты",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_14",
    "group": "contact",
    "role": "subtitle",
    "default": "Контекст маршрута уже сохранён. Нужны только имя и способ связи - детали можно уточнить ниже.",
    "label": "Подзаголовок · Контекст маршрута уже сохранён. Нужны только имя и способ связи - детали можно уто",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_15",
    "group": "contact",
    "role": "subtitle",
    "default": "Расскажите, как с вами связаться - подберём самостоятельный маршрут или формат с Алёной. Длинное сообщение не обязательно.",
    "label": "Подзаголовок · Расскажите, как с вами связаться - подберём самостоятельный маршрут или формат с А",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_16",
    "group": "contact",
    "role": "subtitle",
    "default": "Оставьте контакт - уточним наличие или сообщим о запуске. Название позиции передаётся автоматически, если вы пришли со страницы товара.",
    "label": "Подзаголовок · Оставьте контакт - уточним наличие или сообщим о запуске. Название позиции передаё",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_17",
    "group": "contact",
    "role": "subtitle",
    "default": "Контекст открытки сохраняется автоматически. Достаточно имени и контакта.",
    "label": "Подзаголовок · Контекст открытки сохраняется автоматически. Достаточно имени и контакта.",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_18",
    "group": "contact",
    "role": "subtitle",
    "default": "Можно спросить о месте на фото или предложить свой снимок - сначала оставьте контакт.",
    "label": "Подзаголовок · Можно спросить о месте на фото или предложить свой снимок - сначала оставьте конта",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_19",
    "group": "contact",
    "role": "subtitle",
    "default": "Если материал навёл на мысль о маршруте - напишите. Ссылку на статью сохраним в заявке.",
    "label": "Подзаголовок · Если материал навёл на мысль о маршруте - напишите. Ссылку на статью сохраним в за",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_20",
    "group": "contact",
    "role": "subtitle",
    "default": "Оставьте контакт и расскажите, чем вам помочь.",
    "label": "Подзаголовок · Оставьте контакт и расскажите, чем вам помочь.",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_21",
    "group": "contact",
    "role": "eyebrow",
    "default": "Мероприятия",
    "label": "Надзаголовок · Мероприятия",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_22",
    "group": "contact",
    "role": "eyebrow",
    "default": "Байкал из Иркутска",
    "label": "Надзаголовок · Байкал из Иркутска",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_23",
    "group": "contact",
    "role": "eyebrow",
    "default": "Паспорт путешественника",
    "label": "Надзаголовок · Паспорт путешественника",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_24",
    "group": "contact",
    "role": "eyebrow",
    "default": "Иркутск с Алёной",
    "label": "Надзаголовок · Иркутск с Алёной",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_25",
    "group": "contact",
    "role": "eyebrow",
    "default": "Сувениры",
    "label": "Надзаголовок · Сувениры",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_26",
    "group": "contact",
    "role": "eyebrow",
    "default": "AR-открытки",
    "label": "Надзаголовок · AR-открытки",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_27",
    "group": "contact",
    "role": "eyebrow",
    "default": "Фотоархив",
    "label": "Надзаголовок · Фотоархив",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_28",
    "group": "contact",
    "role": "eyebrow",
    "default": "Исследовать",
    "label": "Надзаголовок · Исследовать",
    "scope": "chrome"
  },
  {
    "key": "contact_chrome_29",
    "group": "contact",
    "role": "eyebrow",
    "default": "Контакты",
    "label": "Надзаголовок · Контакты",
    "scope": "chrome"
  },
  {
    "key": "contact_cta_01",
    "group": "contact",
    "role": "heading",
    "default": "Подобрать мне прогулку",
    "label": "Заголовок · Подобрать мне прогулку",
    "scope": "cta"
  },
  {
    "key": "contact_cta_02",
    "group": "contact",
    "role": "heading",
    "default": "Пройти с Алёной",
    "label": "Заголовок · Пройти с Алёной",
    "scope": "cta"
  },
  {
    "key": "contact_cta_03",
    "group": "contact",
    "role": "heading",
    "default": "Хотите пройти этот маршрут с Алёной?",
    "label": "Заголовок · Хотите пройти этот маршрут с Алёной?",
    "scope": "cta"
  },
  {
    "key": "contact_cta_04",
    "group": "contact",
    "role": "heading",
    "default": "Есть задача для гостей, команды или проекта?",
    "label": "Заголовок · Есть задача для гостей, команды или проекта?",
    "scope": "cta"
  },
  {
    "key": "contact_cta_05",
    "group": "contact",
    "role": "heading",
    "default": "Уточнить наличие",
    "label": "Заголовок · Уточнить наличие",
    "scope": "cta"
  },
  {
    "key": "contact_cta_06",
    "group": "contact",
    "role": "heading",
    "default": "Есть фото Иркутска?",
    "label": "Заголовок · Есть фото Иркутска?",
    "scope": "cta"
  },
  {
    "key": "contact_cta_07",
    "group": "contact",
    "role": "heading",
    "default": "Увидеть это место",
    "label": "Заголовок · Увидеть это место",
    "scope": "cta"
  },
  {
    "key": "contact_cta_08",
    "group": "contact",
    "role": "heading",
    "default": "Написать об открытке",
    "label": "Заголовок · Написать об открытке",
    "scope": "cta"
  },
  {
    "key": "contact_cta_09",
    "group": "contact",
    "role": "heading",
    "default": "Увидеть это в маршруте",
    "label": "Заголовок · Увидеть это в маршруте",
    "scope": "cta"
  },
  {
    "key": "contact_cta_10",
    "group": "contact",
    "role": "heading",
    "default": "Задать вопрос о городе",
    "label": "Заголовок · Задать вопрос о городе",
    "scope": "cta"
  },
  {
    "key": "contact_cta_11",
    "group": "contact",
    "role": "heading",
    "default": "Связаться по товарам",
    "label": "Заголовок · Связаться по товарам",
    "scope": "cta"
  },
  {
    "key": "contact_cta_12",
    "group": "contact",
    "role": "heading",
    "default": "Связаться",
    "label": "Заголовок · Связаться",
    "scope": "cta"
  },
  {
    "key": "contact_cta_13",
    "group": "contact",
    "role": "subtitle",
    "default": "Оставьте имя и контакт - подберём самостоятельный маршрут или формат с Алёной. Длинное сообщение не обязательно.",
    "label": "Подзаголовок · Оставьте имя и контакт - подберём самостоятельный маршрут или формат с Алёной. Дли",
    "scope": "cta"
  },
  {
    "key": "contact_cta_14",
    "group": "contact",
    "role": "subtitle",
    "default": "Можно пройти маршрут самостоятельно или запросить прогулку с автором навигатора.",
    "label": "Подзаголовок · Можно пройти маршрут самостоятельно или запросить прогулку с автором навигатора.",
    "scope": "cta"
  },
  {
    "key": "contact_cta_15",
    "group": "contact",
    "role": "subtitle",
    "default": "Контекст маршрута уже сохранён. Нужны имя и контакт - даты и компанию можно уточнить при желании.",
    "label": "Подзаголовок · Контекст маршрута уже сохранён. Нужны имя и контакт - даты и компанию можно уточни",
    "scope": "cta"
  },
  {
    "key": "contact_cta_16",
    "group": "contact",
    "role": "subtitle",
    "default": "Опишите, что нужно: программа по Иркутску, сопровождение турпроекта или обучение персонала.",
    "label": "Подзаголовок · Опишите, что нужно: программа по Иркутску, сопровождение турпроекта или обучение п",
    "scope": "cta"
  },
  {
    "key": "contact_cta_17",
    "group": "contact",
    "role": "subtitle",
    "default": "Напишите по товару - уточним наличие, предзаказ или связь с мастером. Название позиции передаётся автоматически.",
    "label": "Подзаголовок · Напишите по товару - уточним наличие, предзаказ или связь с мастером. Название поз",
    "scope": "cta"
  },
  {
    "key": "contact_cta_18",
    "group": "contact",
    "role": "subtitle",
    "default": "Можно предложить фото для архива. Перед публикацией оно пройдёт модерацию.",
    "label": "Подзаголовок · Можно предложить фото для архива. Перед публикацией оно пройдёт модерацию.",
    "scope": "cta"
  },
  {
    "key": "contact_cta_19",
    "group": "contact",
    "role": "subtitle",
    "default": "Хотите пройти мимо этого места в маршруте или узнать больше об истории кадра?",
    "label": "Подзаголовок · Хотите пройти мимо этого места в маршруте или узнать больше об истории кадра?",
    "scope": "cta"
  },
  {
    "key": "contact_cta_20",
    "group": "contact",
    "role": "subtitle",
    "default": "Оставьте контакт - сообщим о готовности набора или поможем с предзаказом. Контекст открытки сохраняется автоматически.",
    "label": "Подзаголовок · Оставьте контакт - сообщим о готовности набора или поможем с предзаказом. Контекст",
    "scope": "cta"
  },
  {
    "key": "contact_cta_21",
    "group": "contact",
    "role": "subtitle",
    "default": "Расскажите, что вас заинтересовало - подскажем маршрут или формат прогулки.",
    "label": "Подзаголовок · Расскажите, что вас заинтересовало - подскажем маршрут или формат прогулки.",
    "scope": "cta"
  },
  {
    "key": "contact_cta_22",
    "group": "contact",
    "role": "subtitle",
    "default": "Если хотите углубиться в тему или собрать маршрут по материалам «Полезно про Иркутск» - напишите.",
    "label": "Подзаголовок · Если хотите углубиться в тему или собрать маршрут по материалам «Полезно про Иркут",
    "scope": "cta"
  },
  {
    "key": "contact_cta_23",
    "group": "contact",
    "role": "subtitle",
    "default": "Уточним наличие, сроки изготовления или поможем с заказом у мастера.",
    "label": "Подзаголовок · Уточним наличие, сроки изготовления или поможем с заказом у мастера.",
    "scope": "cta"
  },
  {
    "key": "contact_cta_24",
    "group": "contact",
    "role": "subtitle",
    "default": "По вопросам проекта, маршрутов и программ - напишите. Длинное сообщение не обязательно.",
    "label": "Подзаголовок · По вопросам проекта, маршрутов и программ - напишите. Длинное сообщение не обязате",
    "scope": "cta"
  },
  {
    "key": "contact_cta_25",
    "group": "contact",
    "role": "subtitle",
    "default": "Оставьте имя и контакт - ответим по указанному способу связи.",
    "label": "Подзаголовок · Оставьте имя и контакт - ответим по указанному способу связи.",
    "scope": "cta"
  },
  {
    "key": "contact_cta_26",
    "group": "contact",
    "role": "subtitle",
    "default": "Напишите - ответим по указанному контакту.",
    "label": "Подзаголовок · Напишите - ответим по указанному контакту.",
    "scope": "cta"
  },
  {
    "key": "business_businesscopy_01",
    "group": "business",
    "role": "heading",
    "default": "Бриф",
    "label": "Заголовок · Бриф",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_02",
    "group": "business",
    "role": "heading",
    "default": "Предложение",
    "label": "Заголовок · Предложение",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_03",
    "group": "business",
    "role": "heading",
    "default": "Реализация",
    "label": "Заголовок · Реализация",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_04",
    "group": "business",
    "role": "heading",
    "default": "Обратная связь",
    "label": "Заголовок · Обратная связь",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_05",
    "group": "business",
    "role": "heading",
    "default": "Авторский взгляд на город",
    "label": "Заголовок · Авторский взгляд на город",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_06",
    "group": "business",
    "role": "heading",
    "default": "Опыт с разными аудиториями",
    "label": "Заголовок · Опыт с разными аудиториями",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_07",
    "group": "business",
    "role": "heading",
    "default": "Связка контента и поля",
    "label": "Заголовок · Связка контента и поля",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_08",
    "group": "business",
    "role": "heading",
    "default": "Спокойная организация",
    "label": "Заголовок · Спокойная организация",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_09",
    "group": "business",
    "role": "heading",
    "default": "Программа под ключ",
    "label": "Заголовок · Программа под ключ",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_10",
    "group": "business",
    "role": "heading",
    "default": "Экспертное сопровождение",
    "label": "Заголовок · Экспертное сопровождение",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_11",
    "group": "business",
    "role": "heading",
    "default": "Обучение и воркшопы",
    "label": "Заголовок · Обучение и воркшопы",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_12",
    "group": "business",
    "role": "heading",
    "default": "Консультация",
    "label": "Заголовок · Консультация",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_13",
    "group": "business",
    "role": "heading",
    "default": "Для бизнеса - программы по Иркутску, обучение персонала и турпроекты",
    "label": "Заголовок · Для бизнеса - программы по Иркутску, обучение персонала и турпроекты",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_14",
    "group": "business",
    "role": "subtitle",
    "default": "Вы описываете задачу, даты, аудиторию и ограничения. Мы уточняем детали в переписке или созвоне.",
    "label": "Подзаголовок · Вы описываете задачу, даты, аудиторию и ограничения. Мы уточняем детали в переписк",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_15",
    "group": "business",
    "role": "subtitle",
    "default": "Готовим формат, структуру программы и ориентир по срокам. Без шаблонных «пакетов» - под вашу задачу.",
    "label": "Подзаголовок · Готовим формат, структуру программы и ориентир по срокам. Без шаблонных «пакетов» ",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_16",
    "group": "business",
    "role": "subtitle",
    "default": "Согласуем программу, подключаем маршруты и сопровождение. На месте - авторский взгляд и спокойная организация.",
    "label": "Подзаголовок · Согласуем программу, подключаем маршруты и сопровождение. На месте - авторский взг",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_17",
    "group": "business",
    "role": "subtitle",
    "default": "После проекта фиксируем выводы - чтобы следующий раз было ещё точнее под вашу аудиторию.",
    "label": "Подзаголовок · После проекта фиксируем выводы - чтобы следующий раз было ещё точнее под вашу ауди",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_18",
    "group": "business",
    "role": "subtitle",
    "default": "Не «топ-10 мест», а контекст, история и маршруты, собранные с пониманием Иркутска.",
    "label": "Подзаголовок · Не «топ-10 мест», а контекст, история и маршруты, собранные с пониманием Иркутска.",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_19",
    "group": "business",
    "role": "subtitle",
    "default": "Делегации, корпоративы, гости отелей, тургруппы - умеем говорить на языке задачи, а не экскурсионного штампа.",
    "label": "Подзаголовок · Делегации, корпоративы, гости отелей, тургруппы - умеем говорить на языке задачи, ",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_20",
    "group": "business",
    "role": "subtitle",
    "default": "«Полезно про Иркутск» - это маршруты, материалы и экспертиза. B2B-формат опирается на живую базу проекта.",
    "label": "Подзаголовок · «Полезно про Иркутск» - это маршруты, материалы и экспертиза. B2B-формат опирается",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_21",
    "group": "business",
    "role": "subtitle",
    "default": "Чёткий тайминг, продуманная логистика и сопровождение без суеты - важно для бизнес-аудитории.",
    "label": "Подзаголовок · Чёткий тайминг, продуманная логистика и сопровождение без суеты - важно для бизнес",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_22",
    "group": "business",
    "role": "subtitle",
    "default": "От брифа до сопровождения на месте: маршрут, тайминг, точки, гид.",
    "label": "Подзаголовок · От брифа до сопровождения на месте: маршрут, тайминг, точки, гид.",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_23",
    "group": "business",
    "role": "subtitle",
    "default": "Подключение к вашему проекту: аудит, доработка маршрута, брифинг команды.",
    "label": "Подзаголовок · Подключение к вашему проекту: аудит, доработка маршрута, брифинг команды.",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_24",
    "group": "business",
    "role": "subtitle",
    "default": "Офлайн-сессии для персонала отеля, ресторана или гидов партнёра.",
    "label": "Подзаголовок · Офлайн-сессии для персонала отеля, ресторана или гидов партнёра.",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_25",
    "group": "business",
    "role": "subtitle",
    "default": "Разовый созвон или письменный разбор задачи перед запуском сезона.",
    "label": "Подзаголовок · Разовый созвон или письменный разбор задачи перед запуском сезона.",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_26",
    "group": "business",
    "role": "subtitle",
    "default": "B2B-направление «Полезно про Иркутск»: программы для компаний, отелей и турпроектов в Иркутске. Авторские маршруты, сопровождение делегаций и обучение персонала с Алёной Ямщиковой.",
    "label": "Подзаголовок · B2B-направление «Полезно про Иркутск»: программы для компаний, отелей и турпроекто",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_27",
    "group": "business",
    "role": "heading",
    "default": "С чего начать, если задача ещё сырая?",
    "label": "Заголовок · С чего начать, если задача ещё сырая?",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_28",
    "group": "business",
    "role": "heading",
    "default": "Работаете только с крупными компаниями?",
    "label": "Заголовок · Работаете только с крупными компаниями?",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_29",
    "group": "business",
    "role": "heading",
    "default": "Можно взять готовый маршрут с сайта?",
    "label": "Заголовок · Можно взять готовый маршрут с сайта?",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_30",
    "group": "business",
    "role": "heading",
    "default": "Как узнать условия и стоимость?",
    "label": "Заголовок · Как узнать условия и стоимость?",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_31",
    "group": "business",
    "role": "subtitle",
    "default": "Заполните форму с тем, что уже известно - даты, примерный состав, цель визита. Мы вернёмся с уточняющими вопросами и предложим формат.",
    "label": "Подзаголовок · Заполните форму с тем, что уже известно - даты, примерный состав, цель визита. Мы ",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_32",
    "group": "business",
    "role": "subtitle",
    "default": "Нет. Подходим и к небольшим отелям, гастропроектам и локальным турагентствам, если задача связана с качественным показом Иркутска.",
    "label": "Подзаголовок · Нет. Подходим и к небольшим отелям, гастропроектам и локальным турагентствам, если",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_33",
    "group": "business",
    "role": "subtitle",
    "default": "Да. Многие авторские маршруты «Полезно про Иркутск» доступны в корпоративном формате - адаптируем под группу и задачу.",
    "label": "Подзаголовок · Да. Многие авторские маршруты «Полезно про Иркутск» доступны в корпоративном форма",
    "scope": "businesscopy"
  },
  {
    "key": "business_businesscopy_34",
    "group": "business",
    "role": "subtitle",
    "default": "Условия и стоимость предоставляются по запросу. Опишите задачу в форме или свяжитесь с Алёной, чтобы обсудить детали.",
    "label": "Подзаголовок · Условия и стоимость предоставляются по запросу. Опишите задачу в форме или свяжите",
    "scope": "businesscopy"
  },
  {
    "key": "shared_prelaunch_01",
    "group": "shared",
    "role": "heading",
    "default": "Увидеть Иркутск пешком",
    "label": "Заголовок · Увидеть Иркутск пешком",
    "scope": "prelaunch"
  },
  {
    "key": "shared_prelaunch_02",
    "group": "shared",
    "role": "heading",
    "default": "Прогулки с Алёной",
    "label": "Заголовок · Прогулки с Алёной",
    "scope": "prelaunch"
  },
  {
    "key": "shared_prelaunch_03",
    "group": "shared",
    "role": "heading",
    "default": "Локальные вещи с историей города",
    "label": "Заголовок · Локальные вещи с историей города",
    "scope": "prelaunch"
  },
  {
    "key": "shared_prelaunch_04",
    "group": "shared",
    "role": "heading",
    "default": "Открытки, которые продолжаются в цифровом формате",
    "label": "Заголовок · Открытки, которые продолжаются в цифровом формате",
    "scope": "prelaunch"
  },
  {
    "key": "shared_prelaunch_05",
    "group": "shared",
    "role": "heading",
    "default": "Архив визуальной истории Иркутска",
    "label": "Заголовок · Архив визуальной истории Иркутска",
    "scope": "prelaunch"
  },
  {
    "key": "shared_prelaunch_06",
    "group": "shared",
    "role": "heading",
    "default": "Кто проводит прогулки",
    "label": "Заголовок · Кто проводит прогулки",
    "scope": "prelaunch"
  },
  {
    "key": "shared_prelaunch_07",
    "group": "shared",
    "role": "heading",
    "default": "События города в одном месте",
    "label": "Заголовок · События города в одном месте",
    "scope": "prelaunch"
  },
  {
    "key": "shared_prelaunch_08",
    "group": "shared",
    "role": "heading",
    "default": "Клуб вокруг Иркутска",
    "label": "Заголовок · Клуб вокруг Иркутска",
    "scope": "prelaunch"
  },
  {
    "key": "shared_prelaunch_09",
    "group": "shared",
    "role": "subtitle",
    "default": "Подберём прогулку по вашим интересам: исторический центр, деревянная архитектура, городские истории и детали. Можно гулять самостоятельно или вместе с Алёной.",
    "label": "Подзаголовок · Подберём прогулку по вашим интересам: исторический центр, деревянная архитектура, ",
    "scope": "prelaunch"
  },
  {
    "key": "shared_prelaunch_10",
    "group": "shared",
    "role": "subtitle",
    "default": "Авторские экскурсии появятся в каталоге после редакционной подготовки. Пока можно написать - подберём формат под ваш день и компанию.",
    "label": "Подзаголовок · Авторские экскурсии появятся в каталоге после редакционной подготовки. Пока можно ",
    "scope": "prelaunch"
  },
  {
    "key": "shared_prelaunch_11",
    "group": "shared",
    "role": "subtitle",
    "default": "Расскажем о сувенирах и работах иркутских мастеров. Напишите нам, чтобы узнать подробности.",
    "label": "Подзаголовок · Расскажем о сувенирах и работах иркутских мастеров. Напишите нам, чтобы узнать под",
    "scope": "prelaunch"
  },
  {
    "key": "shared_prelaunch_12",
    "group": "shared",
    "role": "subtitle",
    "default": "Открытки соединяют изображение города с цифровой историей места. Чтобы узнать подробности, напишите нам.",
    "label": "Подзаголовок · Открытки соединяют изображение города с цифровой историей места. Чтобы узнать подр",
    "scope": "prelaunch"
  },
  {
    "key": "shared_prelaunch_13",
    "group": "shared",
    "role": "subtitle",
    "default": "Старые и современные кадры, улицы и места, связанные с маршрутами и историями города.",
    "label": "Подзаголовок · Старые и современные кадры, улицы и места, связанные с маршрутами и историями горо",
    "scope": "prelaunch"
  },
  {
    "key": "shared_prelaunch_14",
    "group": "shared",
    "role": "subtitle",
    "default": "Автор проекта - Алёна Ямщикова. Напишите нам, чтобы узнать о прогулках и гидах.",
    "label": "Подзаголовок · Автор проекта - Алёна Ямщикова. Напишите нам, чтобы узнать о прогулках и гидах.",
    "scope": "prelaunch"
  },
  {
    "key": "shared_prelaunch_15",
    "group": "shared",
    "role": "subtitle",
    "default": "Календарь фестивалей, выставок и городских встреч появится здесь. Пока ближайших дат нет - можно следить за анонсами в Telegram или написать, если хотите предложить событие.",
    "label": "Подзаголовок · Календарь фестивалей, выставок и городских встреч появится здесь. Пока ближайших д",
    "scope": "prelaunch"
  },
  {
    "key": "shared_prelaunch_16",
    "group": "shared",
    "role": "subtitle",
    "default": "Закрытые материалы, маршруты и разговоры о городе - на Boosty.",
    "label": "Подзаголовок · Закрытые материалы, маршруты и разговоры о городе - на Boosty.",
    "scope": "prelaunch"
  },
  {
    "key": "postcards_arsteps_1_title",
    "group": "postcards",
    "role": "heading",
    "default": "Получите открытку",
    "label": "Заголовок · Получите открытку",
    "scope": "arsteps"
  },
  {
    "key": "postcards_arsteps_1_subtitle",
    "group": "postcards",
    "role": "subtitle",
    "default": "Печатная открытка с QR-кодом - в наборе сувениров «Полезно про Иркутск» или у партнёров.",
    "label": "Подзаголовок · Печатная открытка с QR-кодом - в наборе сувениров «Полезно про Иркутск» или у парт",
    "scope": "arsteps"
  },
  {
    "key": "postcards_arsteps_2_title",
    "group": "postcards",
    "role": "heading",
    "default": "Наведите камеру",
    "label": "Заголовок · Наведите камеру",
    "scope": "arsteps"
  },
  {
    "key": "postcards_arsteps_2_subtitle",
    "group": "postcards",
    "role": "subtitle",
    "default": "Обычный QR-код ведёт на сайт «Полезно про Иркутск» - без установки AR-приложения.",
    "label": "Подзаголовок · Обычный QR-код ведёт на сайт «Полезно про Иркутск» - без установки AR-приложения.",
    "scope": "arsteps"
  },
  {
    "key": "postcards_arsteps_3_title",
    "group": "postcards",
    "role": "heading",
    "default": "Смотрите историю",
    "label": "Заголовок · Смотрите историю",
    "scope": "arsteps"
  },
  {
    "key": "postcards_arsteps_3_subtitle",
    "group": "postcards",
    "role": "subtitle",
    "default": "Видео, аудио или анимация - по желанию, без автозвука и без фейковых эффектов.",
    "label": "Подзаголовок · Видео, аудио или анимация - по желанию, без автозвука и без фейковых эффектов.",
    "scope": "arsteps"
  },
  {
    "key": "postcards_arsteps_4_title",
    "group": "postcards",
    "role": "heading",
    "default": "Идите дальше",
    "label": "Заголовок · Идите дальше",
    "scope": "arsteps"
  },
  {
    "key": "postcards_arsteps_4_subtitle",
    "group": "postcards",
    "role": "subtitle",
    "default": "Маршрут, фотоархив, сувениры - всё связано с тем же местом в городе.",
    "label": "Подзаголовок · Маршрут, фотоархив, сувениры - всё связано с тем же местом в городе.",
    "scope": "arsteps"
  },
  {
    "key": "souvenirs_souvsteps_1_title",
    "group": "souvenirs",
    "role": "heading",
    "default": "Выберите товар",
    "label": "Заголовок · Выберите товар",
    "scope": "souvsteps"
  },
  {
    "key": "souvenirs_souvsteps_1_subtitle",
    "group": "souvenirs",
    "role": "subtitle",
    "default": "Откройте карточку - там описание, связь с маршрутами и форма заявки.",
    "label": "Подзаголовок · Откройте карточку - там описание, связь с маршрутами и форма заявки.",
    "scope": "souvsteps"
  },
  {
    "key": "souvenirs_souvsteps_2_title",
    "group": "souvenirs",
    "role": "heading",
    "default": "Оставьте заявку",
    "label": "Заголовок · Оставьте заявку",
    "scope": "souvsteps"
  },
  {
    "key": "souvenirs_souvsteps_2_subtitle",
    "group": "souvenirs",
    "role": "subtitle",
    "default": "Укажите контакт и количество. Оплаты на сайте нет - только запрос.",
    "label": "Подзаголовок · Укажите контакт и количество. Оплаты на сайте нет - только запрос.",
    "scope": "souvsteps"
  },
  {
    "key": "souvenirs_souvsteps_3_title",
    "group": "souvenirs",
    "role": "heading",
    "default": "Согласуем детали",
    "label": "Заголовок · Согласуем детали",
    "scope": "souvsteps"
  },
  {
    "key": "souvenirs_souvsteps_3_subtitle",
    "group": "souvenirs",
    "role": "subtitle",
    "default": "Мы ответим лично: наличие, сроки, доставка или самовывоз в Иркутске.",
    "label": "Подзаголовок · Мы ответим лично: наличие, сроки, доставка или самовывоз в Иркутске.",
    "scope": "souvsteps"
  },
  {
    "key": "passport_fallback_title",
    "group": "passport",
    "role": "heading",
    "default": "Паспорт\nпутешественника",
    "label": "Заголовок · Паспорт / путешественника"
  }
] as const satisfies readonly PublicHeadingDefinition[];

const byKey = new Map<string, PublicHeadingDefinition>(PUBLIC_HEADINGS.map(def => [def.key, def]));
const lookupKey = (scope:string, role:HeadingRole, text:string) => scope + "\u0000" + role + "\u0000" + text;
const byDefault = new Map<string,string>((PUBLIC_HEADINGS as readonly PublicHeadingDefinition[]).filter(def=>def.scope)
  .map(def=>[lookupKey(def.scope!,def.role,def.default),def.key]));

/** Only named static content dictionaries use this second lookup; entity titles stay in their collections. */
export function headingByDefault(scope:string, role:HeadingRole, text:string): string | undefined {
  return byDefault.get(lookupKey(scope,role,text));
}
export type PublicHeadingOverrides = Record<string,string>;

export function normalizeHeading(value:unknown):string {
  return typeof value === "string" ? value.replace(/\r\n?/g,"\n").trim() : "";
}
export function normalizeHeadingOverrides(value:unknown):PublicHeadingOverrides {
  if (!value || typeof value !== "object") return {};
  const raw = value as Record<string,unknown>;
  return Object.fromEntries(PUBLIC_HEADINGS.flatMap(def=> {
    const text=normalizeHeading(raw[def.key]);return text && text !== def.default ? [[def.key,text]] : [];
  }));
}
export function visibleHeadingText(overrides:PublicHeadingOverrides,field:string|undefined,fallback=""):string {
  const definition=field ? byKey.get(field) : undefined;
  const raw=definition ? normalizeHeading(overrides[definition.key]) || normalizeHeading(fallback) || definition.default : fallback;
  // Never glue words across the owner's explicit line break. Preserve all internal LF.
  return raw.split("\n").map(line=>formatRussianText(line)).join("\n");
}
