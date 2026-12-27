import { PublicHeadings } from "./payload/globals/PublicHeadings";
import sharp from "sharp";
import { buildConfig } from "payload";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { RelativeSafeLinkFeature } from "./payload/lexical/safe-link-feature";
import { ru } from "payload/i18n/ru";
import path from "path";

import { Users } from "./payload/collections/Users";
import { recoveryEmail } from "./payload/recovery";
import { Media } from "./payload/collections/Media";
import { Routes } from "./payload/collections/Routes";
import { Places } from "./payload/collections/Places";
import { Articles } from "./payload/collections/Articles";
import { Events } from "./payload/collections/Events";
import { Products } from "./payload/collections/Products";
import { Excursions } from "./payload/collections/Excursions";
import { BusinessServices } from "./payload/collections/BusinessServices";
import { Reviews } from "./payload/collections/Reviews";
import { Photos } from "./payload/collections/Photos";
import { Leads } from "./payload/collections/Leads";
import { Guides } from "./payload/collections/Guides";
import { Makers } from "./payload/collections/Makers";
import { Partners } from "./payload/collections/Partners";
import { PassportCategories } from "./payload/collections/PassportCategories";
import { PassportPages } from "./payload/collections/PassportPages";
import { ArPostcards } from "./payload/collections/ArPostcards";
import { SiteSettings } from "./payload/globals/SiteSettings";
import { Navigation } from "./payload/globals/Navigation";
import { DEFAULT_SITE_HOST } from "./lib/site-url";

const projectRoot = path.resolve(process.env.PAYLOAD_ROOT?.trim() || process.cwd());

export default buildConfig({
  email: recoveryEmail,
  sharp,
  admin: {
    user: Users.slug,
    // Keep account email-derived identifiers off third-party avatar services.
    avatar: "default",
    importMap: {
      baseDir: projectRoot,
    },
    meta: {
      titleSuffix: "— Полезно про Иркутск CMS",
    },
    dateFormat: "dd.MM.yyyy",
    components: {
      beforeNavLinks: ["./payload/components/AdminTodayNav#default"],
      views: {
        editorTasks: { Component: "./payload/components/EditorTaskView#default", path: "/editor-tasks", exact: true, meta: { title: "Редакционная очередь" } },
        factEvidence: { Component: "./payload/components/FactEvidenceView#default", path: "/fact-evidence", exact: true, meta: { title: "Проверка фактов" } },
        pagePreview: { Component: "./payload/components/PagePreviewView#default", path: "/page-preview", exact: true, meta: { title: "Предпросмотр сайта" } },
        dashboard: {
          Component: "./payload/components/OwnerDashboardView#default",
          meta: {
            title: "Главная",
          },
        },
      },
    },
  },
  collections: [
    Leads,
    Excursions,
    BusinessServices,
    Routes,
    Articles,
    Photos,
    Reviews,
    Events,
    Products,
    Makers,
    ArPostcards,
    Guides,
    Media,
    Users,
    Places,
    Partners,
    PassportCategories,
    PassportPages,
  ],
  globals: [SiteSettings, Navigation, PublicHeadings],
  editor: lexicalEditor({
    features: ({ defaultFeatures }) => defaultFeatures.map((feature) =>
      feature.key === "link" ? RelativeSafeLinkFeature() : feature,
    ),
  }),
  secret: (() => {
    const secret = process.env.PAYLOAD_SECRET?.trim();
    if (secret) return secret;
    const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL?.toLowerCase() ?? "";
    const looksPublic =
      process.env.NODE_ENV === "production" ||
      serverUrl.includes(DEFAULT_SITE_HOST) ||
      (!serverUrl.includes("localhost") &&
        !serverUrl.includes("127.0.0.1") &&
        serverUrl.startsWith("https://"));
    if (looksPublic) {
      throw new Error("PAYLOAD_SECRET is required on public/production hosts");
    }
    return "dev-only-payload-secret";
  })(),
  graphQL: {
    disable: true,
  },
  typescript: {
    // This repository excludes generated Payload types; generate explicitly when needed.
    autoGenerate: false,
    outputFile: path.resolve(projectRoot, "payload-types.ts"),
  },
  db: postgresAdapter({
    migrationDir: path.resolve(projectRoot, "payload/migrations"),
    pool: {
      connectionString: process.env.DATABASE_URL || "",
      ...(process.env.PHASE15_DB_POOL_MAX
        ? { max: Number(process.env.PHASE15_DB_POOL_MAX) }
        : {}),
    },
    // Never let app startup or Next page-data workers push schema; local schema
    // changes use the explicit db:push script and releases use versioned migrations.
    push: false,
  }),
  upload: {
    limits: {
      fileSize: 50_000_000,
    },
  },
  plugins: [],
  i18n: {
    fallbackLanguage: "ru",
    supportedLanguages: { ru },
    translations: {
      ru: {
        ...ru.translations,
        general: {
          ...ru.translations.general,
          email: "Электронная почта",
          emailAddress: "Электронная почта",
        },
      },
    },
  },
});
