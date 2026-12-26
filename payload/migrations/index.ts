import * as excursionCardPresentation from "./20261227_010200_excursion_card_presentation";
import * as routeCardPresentation from "./20261226_235200_route_card_presentation";
import * as routePlaceSupplemental from "./20261226_154200_route_place_supplemental";
import * as routePlaceSources from "./20261226_142500_route_place_sources";
import * as routePointAuthorText from "./20261226_134400_route_point_author_text";
import * as pressSourceMarkFrame from "./20261225_135000_press_source_mark_frame";
import * as catalogOrder from "./20261225_150000_catalog_order_recommendations";
import * as portalFreshness from "./20261225_140000_portal_freshness";
import * as crmOperatorReceipts from "./20261225_030000_crm_operator_receipts";
import * as passportGalleryPress from "./20261225_120000_passport_gallery_press";
import * as eventSubtitle from "./20261225_130000_event_subtitle";
import * as editorTasks from "./20261225_000100_editor_tasks";
import * as factEvidence from "./20261224_210000_fact_evidence";
import * as publicLeadIdempotency from "./20261224_200000_public_lead_idempotency";
import * as crmCoordinator from "./20261224_190000_crm_coordinator";
import * as ownerPush from "./20261224_180000_owner_push";
import * as ownerInbox from './20261224_170000_owner_inbox';
import * as usersLeastPrivilege from "./20261224_160000_users_least_privilege";
import * as publicHeadings from "./20261224_130000_public_headings";
import * as mediaCrop from "./20261224_020000_media_editorial_crop";
import * as articleSubtitle from "./20261224_100000_article_subtitle";
import * as photoCaptionCorrection from "./20261224_090000_photo_caption_correction";
import * as passportMedia from "./20261222_120000_passport_media";
import * as migration_20261127_160900_phase_a_content from './20261127_160900_phase_a_content';
import * as migration_20261128_090000_phase_a_excursion_formats from './20261128_090000_phase_a_excursion_formats';
import * as migration_20261128_100000_phase_b_passport from './20261128_100000_phase_b_passport';
import * as migration_20261128_110000_phase_b_partner_program_enum from './20261128_110000_phase_b_partner_program_enum';
import * as migration_20261129_150000_article_version_status_enum from './20261129_150000_article_version_status_enum';
import * as migration_20261215_064106_cms_owner_experience from './20261215_064106_cms_owner_experience';
import * as migration_20261215_070445_cms_owner_topic_content from './20261215_070445_cms_owner_topic_content';
import * as migration_20261216_120000_home_places from './20261216_120000_home_places';
import * as migration_20261217_090000_premium_navigation from './20261217_090000_premium_navigation';

import * as migration_20261219_200000_passport_stamp_details from './20261219_200000_passport_stamp_details';

export const migrations = [
  {
    up: migration_20261127_160900_phase_a_content.up,
    down: migration_20261127_160900_phase_a_content.down,
    name: '20261127_160900_phase_a_content',
  },
  {
    up: migration_20261128_090000_phase_a_excursion_formats.up,
    down: migration_20261128_090000_phase_a_excursion_formats.down,
    name: '20261128_090000_phase_a_excursion_formats',
  },
  {
    up: migration_20261128_100000_phase_b_passport.up,
    down: migration_20261128_100000_phase_b_passport.down,
    name: '20261128_100000_phase_b_passport',
  },
  {
    up: migration_20261128_110000_phase_b_partner_program_enum.up,
    down: migration_20261128_110000_phase_b_partner_program_enum.down,
    name: '20261128_110000_phase_b_partner_program_enum',
  },
  {
    up: migration_20261129_150000_article_version_status_enum.up,
    down: migration_20261129_150000_article_version_status_enum.down,
    name: '20261129_150000_article_version_status_enum',
  },
  {
    up: migration_20261215_064106_cms_owner_experience.up,
    down: migration_20261215_064106_cms_owner_experience.down,
    name: '20261215_064106_cms_owner_experience',
  },
  {
    up: migration_20261215_070445_cms_owner_topic_content.up,
    down: migration_20261215_070445_cms_owner_topic_content.down,
    name: '20261215_070445_cms_owner_topic_content',
  },
  {
    up: migration_20261216_120000_home_places.up,
    down: migration_20261216_120000_home_places.down,
    name: '20261216_120000_home_places',
  },
  {
    up: migration_20261217_090000_premium_navigation.up,
    down: migration_20261217_090000_premium_navigation.down,
    name: '20261217_090000_premium_navigation',
  },
  {
    up: migration_20261219_200000_passport_stamp_details.up,
    down: migration_20261219_200000_passport_stamp_details.down,
    name: '20261219_200000_passport_stamp_details',
  },
  { name: '20261222_120000_passport_media', up: passportMedia.up, down: passportMedia.down },
  { name: "20261224_020000_media_editorial_crop", up: mediaCrop.up, down: mediaCrop.down },
  { name: "20261224_090000_photo_caption_correction", up: photoCaptionCorrection.up, down: photoCaptionCorrection.down },
  { name: "20261224_100000_article_subtitle", up: articleSubtitle.up, down: articleSubtitle.down },
  { name: "20261224_130000_public_headings", up: publicHeadings.up, down: publicHeadings.down },
  { name: "20261224_160000_users_least_privilege", up: usersLeastPrivilege.up, down: usersLeastPrivilege.down },
  { name: "20261224_170000_owner_inbox", up: ownerInbox.up, down: ownerInbox.down },
  { name: "20261224_180000_owner_push", up: ownerPush.up, down: ownerPush.down },
  { name: "20261224_190000_crm_coordinator", up: crmCoordinator.up, down: crmCoordinator.down },
  { name: "20261224_200000_public_lead_idempotency", up: publicLeadIdempotency.up, down: publicLeadIdempotency.down },
  { name: "20261224_210000_fact_evidence", up: factEvidence.up, down: factEvidence.down },
  { name: "20261225_000100_editor_tasks", up: editorTasks.up, down: editorTasks.down },
  { name: "20261225_030000_crm_operator_receipts", up: crmOperatorReceipts.up, down: crmOperatorReceipts.down },
  { name: "20261225_120000_passport_gallery_press", up: passportGalleryPress.up, down: passportGalleryPress.down },
  { name: "20261225_130000_event_subtitle", up: eventSubtitle.up, down: eventSubtitle.down },
  { name: "20261225_135000_press_source_mark_frame", up: pressSourceMarkFrame.up, down: pressSourceMarkFrame.down },
  { name: "20261225_140000_portal_freshness", up: portalFreshness.up, down: portalFreshness.down },
  { name: "20261225_150000_catalog_order_recommendations", up: catalogOrder.up, down: catalogOrder.down },
  { name: "20261226_134400_route_point_author_text", up: routePointAuthorText.up, down: routePointAuthorText.down },
  { name: "20261226_142500_route_place_sources", up: routePlaceSources.up, down: routePlaceSources.down },
  { name: "20261226_154200_route_place_supplemental", up: routePlaceSupplemental.up, down: routePlaceSupplemental.down },
  { name: "20261226_235200_route_card_presentation", up: routeCardPresentation.up, down: routeCardPresentation.down },
  { name: "20261227_010200_excursion_card_presentation", up: excursionCardPresentation.up, down: excursionCardPresentation.down },
];
