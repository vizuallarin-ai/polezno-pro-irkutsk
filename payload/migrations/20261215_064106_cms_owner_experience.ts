import { MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum__places_v_version_category" AS ENUM('sight', 'food', 'hotel', 'museum', 'park', 'shop', 'other');
  CREATE TYPE "public"."site_settings_guest_destination" AS ENUM('map', 'explore', 'history', 'business', 'passport');
  CREATE TYPE "public"."site_settings_local_destination" AS ENUM('map', 'explore', 'history', 'business', 'passport');
  CREATE TYPE "public"."site_settings_team_destination" AS ENUM('map', 'explore', 'history', 'business', 'passport');
  CREATE TYPE "public"."site_settings_learn_destination" AS ENUM('map', 'explore', 'history', 'business', 'passport');
  CREATE TYPE "public"."enum_navigation_main_nav_item_id" AS ENUM('passport', 'about', 'excursions', 'events', 'business', 'local', 'guest', 'places', 'articles', 'club', 'baikal', 'photos', 'ar-postcards', 'guides', 'souvenirs');
  CREATE TYPE "public"."enum_navigation_main_nav_placement" AS ENUM('main', 'more');
  CREATE TYPE "public"."enum__navigation_v_version_main_nav_item_id" AS ENUM('passport', 'about', 'excursions', 'events', 'business', 'local', 'guest', 'places', 'articles', 'club', 'baikal', 'photos', 'ar-postcards', 'guides', 'souvenirs');
  CREATE TYPE "public"."enum__navigation_v_version_main_nav_placement" AS ENUM('main', 'more');
  CREATE TABLE "_places_v_version_photos" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"image_id" integer NOT NULL,
  	"caption" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_places_v_version_tags" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"tag" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_places_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar NOT NULL,
  	"version_slug" varchar NOT NULL,
  	"version_category" "enum__places_v_version_category",
  	"version_address" varchar,
  	"version_coordinates_lat" numeric NOT NULL,
  	"version_coordinates_lng" numeric NOT NULL,
  	"version_description" varchar,
  	"version_is_local_gem" boolean DEFAULT false,
  	"version_working_hours" varchar,
  	"version_website" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "site_settings_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"articles_id" integer,
  	"routes_id" integer,
  	"excursions_id" integer
  );
  
  CREATE TABLE "_site_settings_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"articles_id" integer,
  	"routes_id" integer,
  	"excursions_id" integer
  );
  
  CREATE TABLE "_navigation_v_version_main_nav" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"item_id" "enum__navigation_v_version_main_nav_item_id",
  	"placement" "enum__navigation_v_version_main_nav_placement",
  	"label" varchar,
  	"visible" boolean DEFAULT true,
  	"external_url" varchar,
  	"href" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_navigation_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_cta_label" varchar,
  	"version_cta_href" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "site_settings" ALTER COLUMN "hero_title" SET DEFAULT 'Здесь про любовь к Иркутску';
  ALTER TABLE "site_settings" ALTER COLUMN "hero_subtitle" SET DEFAULT 'Всё, чтобы влюбиться в этот город с великой историей';
  ALTER TABLE "_site_settings_v" ALTER COLUMN "version_hero_title" SET DEFAULT 'Здесь про любовь к Иркутску';
  ALTER TABLE "_site_settings_v" ALTER COLUMN "version_hero_subtitle" SET DEFAULT 'Всё, чтобы влюбиться в этот город с великой историей';
  ALTER TABLE "navigation_main_nav" ALTER COLUMN "label" DROP NOT NULL;
  ALTER TABLE "navigation_main_nav" ALTER COLUMN "href" DROP NOT NULL;
  ALTER TABLE "navigation" ALTER COLUMN "cta_label" DROP DEFAULT;
  ALTER TABLE "navigation" ALTER COLUMN "cta_href" DROP DEFAULT;
  ALTER TABLE "site_settings" ADD COLUMN "hero_description" varchar DEFAULT 'Паспорт путешественника и штампы, экскурсии и исторические мероприятия, обучение и консалтинг, корпоративные программы и даже идеи, как отметить день рождения.';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_eyebrow" varchar DEFAULT 'С чего начать';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_title" varchar DEFAULT 'Что вы хотите сделать';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_guest_title" varchar DEFAULT 'Приехать в гости';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_guest_description" varchar DEFAULT 'Маршруты и программа на 2–5 дней без штампов.';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_guest_body" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_guest_cta_label" varchar DEFAULT 'Смотреть маршруты';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_guest_destination_id" "site_settings_guest_destination" DEFAULT 'map';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_guest_photo_id" integer;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_guest_order" numeric DEFAULT 0;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_guest_visible" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_local_title" varchar DEFAULT 'Живу в Иркутске';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_local_description" varchar DEFAULT 'Дворы, гиды и места, которые пропускают в путеводителях.';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_local_body" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_local_cta_label" varchar DEFAULT 'Исследовать';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_local_destination_id" "site_settings_local_destination" DEFAULT 'explore';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_local_photo_id" integer;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_local_order" numeric DEFAULT 1;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_local_visible" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_team_title" varchar DEFAULT 'Для команды';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_team_description" varchar DEFAULT 'Корпоративы, делегации и программы под вашу задачу.';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_team_body" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_team_cta_label" varchar DEFAULT 'Обсудить программу';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_team_destination_id" "site_settings_team_destination" DEFAULT 'business';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_team_photo_id" integer;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_team_order" numeric DEFAULT 2;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_team_visible" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_learn_title" varchar DEFAULT 'Узнать город';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_learn_description" varchar DEFAULT 'История, контекст и неочевидные факты об Иркутске.';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_learn_body" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_learn_cta_label" varchar DEFAULT 'Читать';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_learn_destination_id" "site_settings_learn_destination" DEFAULT 'history';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_learn_photo_id" integer;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_learn_order" numeric DEFAULT 3;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_scenarios_learn_visible" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_trust_reviews_title" varchar DEFAULT 'Отзывы гостей';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_trust_approach_title" varchar DEFAULT 'Как устроен подход';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_trust_highlights_item1" varchar DEFAULT 'Маршруты без «топ-10» и сувенирных штампов';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_trust_highlights_item2" varchar DEFAULT 'Живые истории за фасадами деревянных домов';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_trust_highlights_item3" varchar DEFAULT 'Программы под даты, темп и состав группы';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_trust_highlights_item4" varchar DEFAULT 'Материалы о городе, которые остаются после визита';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_photos_eyebrow" varchar DEFAULT 'Фотоархив';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_photos_title" varchar DEFAULT 'Фото Иркутска';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_photos_description" varchar DEFAULT 'Старые и современные снимки города: улицы, фасады, дворы и детали, по которым видно, как менялся Иркутск.';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_photos_cta_label" varchar DEFAULT 'Смотреть фото';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_explore_eyebrow" varchar DEFAULT 'Исследовать Иркутск';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_explore_title" varchar DEFAULT 'Истории, с которых начинается желание увидеть город';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_explore_description" varchar DEFAULT 'Редакторские материалы о местах, эпохах и повседневности - без туристических штампов.';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_explore_cta_label" varchar DEFAULT 'Исследовать Иркутск';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_souvenirs_eyebrow" varchar DEFAULT 'Сувениры';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_souvenirs_title" varchar DEFAULT 'Вещи и открытки с Иркутском';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_souvenirs_description" varchar DEFAULT 'Мерч «Полезно про Иркутск» и работы местных мастеров - карты, постеры и мини-гиды. Заказ по заявке, без оплаты на сайте.';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_souvenirs_cta_label" varchar DEFAULT 'В каталог';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_business_eyebrow" varchar DEFAULT 'B2B';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_business_title" varchar DEFAULT 'Для бизнеса';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_business_description" varchar DEFAULT 'Программы для отелей, ресторанов, турпроектов и делегаций - с авторским взглядом на Иркутск.';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_business_cta_label" varchar DEFAULT 'Подробнее';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_baikal_title" varchar DEFAULT 'Байкал из Иркутска';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_baikal_description" varchar DEFAULT 'Обсудим поездку на Байкал как часть вашей индивидуальной программы.';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_baikal_cta_label" varchar DEFAULT 'Составить индивидуальную программу';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_final_cta_eyebrow" varchar DEFAULT 'Следующий шаг';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_final_cta_title" varchar DEFAULT 'Готовы гулять и узнавать город?';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_sections_final_cta_description" varchar DEFAULT '';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_cta_copy_excursion_label" varchar DEFAULT 'Пойти на экскурсию';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_cta_copy_excursion_order" numeric DEFAULT 0;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_cta_copy_excursion_visible" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_cta_copy_event_label" varchar DEFAULT 'Посетить мероприятие';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_cta_copy_event_order" numeric DEFAULT 1;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_cta_copy_event_visible" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_cta_copy_program_label" varchar DEFAULT 'Составить индивидуальную программу';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_cta_copy_program_order" numeric DEFAULT 2;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_cta_copy_program_visible" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_cta_copy_training_label" varchar DEFAULT 'Пройти обучение';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_cta_copy_training_order" numeric DEFAULT 3;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_cta_copy_training_visible" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_cta_copy_more_label" varchar DEFAULT 'А что ещё есть?';
  ALTER TABLE "site_settings" ADD COLUMN "home_content_cta_copy_more_order" numeric DEFAULT 4;
  ALTER TABLE "site_settings" ADD COLUMN "home_content_cta_copy_more_visible" boolean DEFAULT true;
  ALTER TABLE "site_settings" ADD COLUMN "about_seo_title" varchar DEFAULT 'О проекте - манифест «Полезно про Иркутск»';
  ALTER TABLE "site_settings" ADD COLUMN "about_seo_description" varchar DEFAULT 'История и философия «Полезно про Иркутск». Почему мы создаём авторский навигатор по Иркутску и Байкалу.';
  ALTER TABLE "site_settings" ADD COLUMN "about_copy_quote" varchar DEFAULT 'Иркутск - это город, который меняет тех, кто в нём остаётся';
  ALTER TABLE "site_settings" ADD COLUMN "about_copy_depth_title" varchar DEFAULT 'Глубина вместо поверхности';
  ALTER TABLE "site_settings" ADD COLUMN "about_copy_depth_text" varchar DEFAULT 'Мы не делаем «топ 10 мест». Мы рассказываем истории, которые меняют восприятие города.';
  ALTER TABLE "site_settings" ADD COLUMN "about_copy_locality_title" varchar DEFAULT 'Локальность вместо брендинга';
  ALTER TABLE "site_settings" ADD COLUMN "about_copy_locality_text" varchar DEFAULT 'Иркутск - это не Байкал и не сувенирные нерпы. Это живой город с культурой, историей и людьми.';
  ALTER TABLE "site_settings" ADD COLUMN "about_copy_quality_title" varchar DEFAULT 'Качество вместо количества';
  ALTER TABLE "site_settings" ADD COLUMN "about_copy_quality_text" varchar DEFAULT 'Меньше маршрутов, но каждый - выверен до последней точки. Меньше событий, но каждое - выбрано с любовью.';
  ALTER TABLE "site_settings" ADD COLUMN "about_copy_community_title" varchar DEFAULT 'Сообщество вместо аудитории';
  ALTER TABLE "site_settings" ADD COLUMN "about_copy_community_text" varchar DEFAULT 'Мы строим сообщество людей, которым важен Иркутск. Туристов, которые станут друзьями города.';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_hero_description" varchar DEFAULT 'Паспорт путешественника и штампы, экскурсии и исторические мероприятия, обучение и консалтинг, корпоративные программы и даже идеи, как отметить день рождения.';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_eyebrow" varchar DEFAULT 'С чего начать';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_title" varchar DEFAULT 'Что вы хотите сделать';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_guest_title" varchar DEFAULT 'Приехать в гости';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_guest_description" varchar DEFAULT 'Маршруты и программа на 2–5 дней без штампов.';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_guest_body" varchar;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_guest_cta_label" varchar DEFAULT 'Смотреть маршруты';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_guest_destination_id" "site_settings_guest_destination" DEFAULT 'map';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_guest_photo_id" integer;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_guest_order" numeric DEFAULT 0;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_guest_visible" boolean DEFAULT true;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_local_title" varchar DEFAULT 'Живу в Иркутске';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_local_description" varchar DEFAULT 'Дворы, гиды и места, которые пропускают в путеводителях.';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_local_body" varchar;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_local_cta_label" varchar DEFAULT 'Исследовать';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_local_destination_id" "site_settings_local_destination" DEFAULT 'explore';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_local_photo_id" integer;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_local_order" numeric DEFAULT 1;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_local_visible" boolean DEFAULT true;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_team_title" varchar DEFAULT 'Для команды';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_team_description" varchar DEFAULT 'Корпоративы, делегации и программы под вашу задачу.';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_team_body" varchar;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_team_cta_label" varchar DEFAULT 'Обсудить программу';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_team_destination_id" "site_settings_team_destination" DEFAULT 'business';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_team_photo_id" integer;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_team_order" numeric DEFAULT 2;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_team_visible" boolean DEFAULT true;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_learn_title" varchar DEFAULT 'Узнать город';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_learn_description" varchar DEFAULT 'История, контекст и неочевидные факты об Иркутске.';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_learn_body" varchar;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_learn_cta_label" varchar DEFAULT 'Читать';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_learn_destination_id" "site_settings_learn_destination" DEFAULT 'history';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_learn_photo_id" integer;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_learn_order" numeric DEFAULT 3;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_scenarios_learn_visible" boolean DEFAULT true;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_trust_reviews_title" varchar DEFAULT 'Отзывы гостей';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_trust_approach_title" varchar DEFAULT 'Как устроен подход';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_trust_highlights_item1" varchar DEFAULT 'Маршруты без «топ-10» и сувенирных штампов';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_trust_highlights_item2" varchar DEFAULT 'Живые истории за фасадами деревянных домов';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_trust_highlights_item3" varchar DEFAULT 'Программы под даты, темп и состав группы';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_trust_highlights_item4" varchar DEFAULT 'Материалы о городе, которые остаются после визита';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_photos_eyebrow" varchar DEFAULT 'Фотоархив';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_photos_title" varchar DEFAULT 'Фото Иркутска';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_photos_description" varchar DEFAULT 'Старые и современные снимки города: улицы, фасады, дворы и детали, по которым видно, как менялся Иркутск.';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_photos_cta_label" varchar DEFAULT 'Смотреть фото';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_explore_eyebrow" varchar DEFAULT 'Исследовать Иркутск';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_explore_title" varchar DEFAULT 'Истории, с которых начинается желание увидеть город';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_explore_description" varchar DEFAULT 'Редакторские материалы о местах, эпохах и повседневности - без туристических штампов.';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_explore_cta_label" varchar DEFAULT 'Исследовать Иркутск';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_souvenirs_eyebrow" varchar DEFAULT 'Сувениры';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_souvenirs_title" varchar DEFAULT 'Вещи и открытки с Иркутском';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_souvenirs_description" varchar DEFAULT 'Мерч «Полезно про Иркутск» и работы местных мастеров - карты, постеры и мини-гиды. Заказ по заявке, без оплаты на сайте.';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_souvenirs_cta_label" varchar DEFAULT 'В каталог';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_business_eyebrow" varchar DEFAULT 'B2B';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_business_title" varchar DEFAULT 'Для бизнеса';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_business_description" varchar DEFAULT 'Программы для отелей, ресторанов, турпроектов и делегаций - с авторским взглядом на Иркутск.';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_business_cta_label" varchar DEFAULT 'Подробнее';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_baikal_title" varchar DEFAULT 'Байкал из Иркутска';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_baikal_description" varchar DEFAULT 'Обсудим поездку на Байкал как часть вашей индивидуальной программы.';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_baikal_cta_label" varchar DEFAULT 'Составить индивидуальную программу';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_final_cta_eyebrow" varchar DEFAULT 'Следующий шаг';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_final_cta_title" varchar DEFAULT 'Готовы гулять и узнавать город?';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_sections_final_cta_description" varchar DEFAULT '';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_cta_copy_excursion_label" varchar DEFAULT 'Пойти на экскурсию';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_cta_copy_excursion_order" numeric DEFAULT 0;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_cta_copy_excursion_visible" boolean DEFAULT true;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_cta_copy_event_label" varchar DEFAULT 'Посетить мероприятие';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_cta_copy_event_order" numeric DEFAULT 1;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_cta_copy_event_visible" boolean DEFAULT true;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_cta_copy_program_label" varchar DEFAULT 'Составить индивидуальную программу';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_cta_copy_program_order" numeric DEFAULT 2;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_cta_copy_program_visible" boolean DEFAULT true;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_cta_copy_training_label" varchar DEFAULT 'Пройти обучение';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_cta_copy_training_order" numeric DEFAULT 3;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_cta_copy_training_visible" boolean DEFAULT true;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_cta_copy_more_label" varchar DEFAULT 'А что ещё есть?';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_cta_copy_more_order" numeric DEFAULT 4;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_home_content_cta_copy_more_visible" boolean DEFAULT true;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_about_seo_title" varchar DEFAULT 'О проекте - манифест «Полезно про Иркутск»';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_about_seo_description" varchar DEFAULT 'История и философия «Полезно про Иркутск». Почему мы создаём авторский навигатор по Иркутску и Байкалу.';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_about_copy_quote" varchar DEFAULT 'Иркутск - это город, который меняет тех, кто в нём остаётся';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_about_copy_depth_title" varchar DEFAULT 'Глубина вместо поверхности';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_about_copy_depth_text" varchar DEFAULT 'Мы не делаем «топ 10 мест». Мы рассказываем истории, которые меняют восприятие города.';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_about_copy_locality_title" varchar DEFAULT 'Локальность вместо брендинга';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_about_copy_locality_text" varchar DEFAULT 'Иркутск - это не Байкал и не сувенирные нерпы. Это живой город с культурой, историей и людьми.';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_about_copy_quality_title" varchar DEFAULT 'Качество вместо количества';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_about_copy_quality_text" varchar DEFAULT 'Меньше маршрутов, но каждый - выверен до последней точки. Меньше событий, но каждое - выбрано с любовью.';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_about_copy_community_title" varchar DEFAULT 'Сообщество вместо аудитории';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_about_copy_community_text" varchar DEFAULT 'Мы строим сообщество людей, которым важен Иркутск. Туристов, которые станут друзьями города.';
  ALTER TABLE "navigation_main_nav" ADD COLUMN "item_id" "enum_navigation_main_nav_item_id";
  ALTER TABLE "navigation_main_nav" ADD COLUMN "placement" "enum_navigation_main_nav_placement";
  ALTER TABLE "navigation_main_nav" ADD COLUMN "visible" boolean DEFAULT true;
  ALTER TABLE "navigation_main_nav" ADD COLUMN "external_url" varchar;
  ALTER TABLE "_places_v_version_photos" ADD CONSTRAINT "_places_v_version_photos_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_places_v_version_photos" ADD CONSTRAINT "_places_v_version_photos_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_places_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_places_v_version_tags" ADD CONSTRAINT "_places_v_version_tags_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_places_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_places_v" ADD CONSTRAINT "_places_v_parent_id_places_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings_rels" ADD CONSTRAINT "site_settings_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."site_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_rels" ADD CONSTRAINT "site_settings_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_rels" ADD CONSTRAINT "site_settings_rels_routes_fk" FOREIGN KEY ("routes_id") REFERENCES "public"."routes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings_rels" ADD CONSTRAINT "site_settings_rels_excursions_fk" FOREIGN KEY ("excursions_id") REFERENCES "public"."excursions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_site_settings_v_rels" ADD CONSTRAINT "_site_settings_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_site_settings_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_site_settings_v_rels" ADD CONSTRAINT "_site_settings_v_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_site_settings_v_rels" ADD CONSTRAINT "_site_settings_v_rels_routes_fk" FOREIGN KEY ("routes_id") REFERENCES "public"."routes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_site_settings_v_rels" ADD CONSTRAINT "_site_settings_v_rels_excursions_fk" FOREIGN KEY ("excursions_id") REFERENCES "public"."excursions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_navigation_v_version_main_nav" ADD CONSTRAINT "_navigation_v_version_main_nav_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_navigation_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "_places_v_version_photos_order_idx" ON "_places_v_version_photos" USING btree ("_order");
  CREATE INDEX "_places_v_version_photos_parent_id_idx" ON "_places_v_version_photos" USING btree ("_parent_id");
  CREATE INDEX "_places_v_version_photos_image_idx" ON "_places_v_version_photos" USING btree ("image_id");
  CREATE INDEX "_places_v_version_tags_order_idx" ON "_places_v_version_tags" USING btree ("_order");
  CREATE INDEX "_places_v_version_tags_parent_id_idx" ON "_places_v_version_tags" USING btree ("_parent_id");
  CREATE INDEX "_places_v_parent_idx" ON "_places_v" USING btree ("parent_id");
  CREATE INDEX "_places_v_version_version_slug_idx" ON "_places_v" USING btree ("version_slug");
  CREATE INDEX "_places_v_version_version_updated_at_idx" ON "_places_v" USING btree ("version_updated_at");
  CREATE INDEX "_places_v_version_version_created_at_idx" ON "_places_v" USING btree ("version_created_at");
  CREATE INDEX "_places_v_created_at_idx" ON "_places_v" USING btree ("created_at");
  CREATE INDEX "_places_v_updated_at_idx" ON "_places_v" USING btree ("updated_at");
  CREATE INDEX "site_settings_rels_order_idx" ON "site_settings_rels" USING btree ("order");
  CREATE INDEX "site_settings_rels_parent_idx" ON "site_settings_rels" USING btree ("parent_id");
  CREATE INDEX "site_settings_rels_path_idx" ON "site_settings_rels" USING btree ("path");
  CREATE INDEX "site_settings_rels_articles_id_idx" ON "site_settings_rels" USING btree ("articles_id");
  CREATE INDEX "site_settings_rels_routes_id_idx" ON "site_settings_rels" USING btree ("routes_id");
  CREATE INDEX "site_settings_rels_excursions_id_idx" ON "site_settings_rels" USING btree ("excursions_id");
  CREATE INDEX "_site_settings_v_rels_order_idx" ON "_site_settings_v_rels" USING btree ("order");
  CREATE INDEX "_site_settings_v_rels_parent_idx" ON "_site_settings_v_rels" USING btree ("parent_id");
  CREATE INDEX "_site_settings_v_rels_path_idx" ON "_site_settings_v_rels" USING btree ("path");
  CREATE INDEX "_site_settings_v_rels_articles_id_idx" ON "_site_settings_v_rels" USING btree ("articles_id");
  CREATE INDEX "_site_settings_v_rels_routes_id_idx" ON "_site_settings_v_rels" USING btree ("routes_id");
  CREATE INDEX "_site_settings_v_rels_excursions_id_idx" ON "_site_settings_v_rels" USING btree ("excursions_id");
  CREATE INDEX "_navigation_v_version_main_nav_order_idx" ON "_navigation_v_version_main_nav" USING btree ("_order");
  CREATE INDEX "_navigation_v_version_main_nav_parent_id_idx" ON "_navigation_v_version_main_nav" USING btree ("_parent_id");
  CREATE INDEX "_navigation_v_created_at_idx" ON "_navigation_v" USING btree ("created_at");
  CREATE INDEX "_navigation_v_updated_at_idx" ON "_navigation_v" USING btree ("updated_at");
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_home_content_scenarios_team_photo_id_photos_id_fk" FOREIGN KEY ("home_content_scenarios_team_photo_id") REFERENCES "public"."photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_home_content_scenarios_guest_photo_id_92cd6bac_fk" FOREIGN KEY ("home_content_scenarios_guest_photo_id") REFERENCES "public"."photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_home_content_scenarios_local_photo_id_12b9a51b_fk" FOREIGN KEY ("home_content_scenarios_local_photo_id") REFERENCES "public"."photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_home_content_scenarios_learn_photo_id_e564aba6_fk" FOREIGN KEY ("home_content_scenarios_learn_photo_id") REFERENCES "public"."photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_site_settings_v" ADD CONSTRAINT "_site_settings_v_version_home_content_scenarios_gue_d2966115_fk" FOREIGN KEY ("version_home_content_scenarios_guest_photo_id") REFERENCES "public"."photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_site_settings_v" ADD CONSTRAINT "_site_settings_v_version_home_content_scenarios_loc_bb8451d6_fk" FOREIGN KEY ("version_home_content_scenarios_local_photo_id") REFERENCES "public"."photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_site_settings_v" ADD CONSTRAINT "_site_settings_v_version_home_content_scenarios_tea_7173d074_fk" FOREIGN KEY ("version_home_content_scenarios_team_photo_id") REFERENCES "public"."photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_site_settings_v" ADD CONSTRAINT "_site_settings_v_version_home_content_scenarios_lea_03efb493_fk" FOREIGN KEY ("version_home_content_scenarios_learn_photo_id") REFERENCES "public"."photos"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "site_settings_home_content_scenarios_guest_home_content__idx" ON "site_settings" USING btree ("home_content_scenarios_guest_photo_id");
  CREATE INDEX "site_settings_home_content_scenarios_local_home_content__idx" ON "site_settings" USING btree ("home_content_scenarios_local_photo_id");
  CREATE INDEX "site_settings_home_content_scenarios_team_home_content_s_idx" ON "site_settings" USING btree ("home_content_scenarios_team_photo_id");
  CREATE INDEX "site_settings_home_content_scenarios_learn_home_content__idx" ON "site_settings" USING btree ("home_content_scenarios_learn_photo_id");
  CREATE INDEX "_site_settings_v_version_home_content_scenarios_guest_ve_idx" ON "_site_settings_v" USING btree ("version_home_content_scenarios_guest_photo_id");
  CREATE INDEX "_site_settings_v_version_home_content_scenarios_local_ve_idx" ON "_site_settings_v" USING btree ("version_home_content_scenarios_local_photo_id");
  CREATE INDEX "_site_settings_v_version_home_content_scenarios_team_ver_idx" ON "_site_settings_v" USING btree ("version_home_content_scenarios_team_photo_id");
  CREATE INDEX "_site_settings_v_version_home_content_scenarios_learn_ve_idx" ON "_site_settings_v" USING btree ("version_home_content_scenarios_learn_photo_id");`)
}

export async function down(): Promise<void> {
  // The migration is additive. Retain the schema so app rollback cannot discard owner content.
}
