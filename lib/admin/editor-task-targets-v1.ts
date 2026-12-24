/** Immutable schema mapping for migration 20261225_000100_editor_tasks. Extend with a new version if scope changes. */
export const TASK_TARGETS_V1={
 articles:{label:"Статьи",table:"articles",labelColumn:"title",versions:"_articles_v"},
 places:{label:"Места",table:"places",labelColumn:"title",versions:"_places_v"},
 events:{label:"События",table:"events",labelColumn:"title",versions:null},
 routes:{label:"Маршруты",table:"routes",labelColumn:"title",versions:"_routes_v"},
 excursions:{label:"Экскурсии",table:"excursions",labelColumn:"title",versions:"_excursions_v"},
 partners:{label:"Точки паспорта",table:"partners",labelColumn:"name",versions:"_partners_v"},
 photos:{label:"Фотографии",table:"photos",labelColumn:"title",versions:"_photos_v"},
 media:{label:"Медиа",table:"media",labelColumn:"alt",versions:null},
 guides:{label:"Гиды",table:"guides",labelColumn:"name",versions:"_guides_v"},
 makers:{label:"Мастера",table:"makers",labelColumn:"title",versions:null},
 products:{label:"Сувениры",table:"products",labelColumn:"title",versions:null},
 "ar-postcards":{label:"AR-открытки",table:"ar_postcards",labelColumn:"title",versions:null},
 "passport-pages":{label:"Страницы паспорта",table:"passport_pages",labelColumn:"title",versions:"_passport_pages_v"},
 "business-services":{label:"Услуги для бизнеса",table:"business_services",labelColumn:"title",versions:"_business_services_v"},
} as const;
