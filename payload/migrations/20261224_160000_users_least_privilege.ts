import { sql, type MigrateUpArgs, type MigrateDownArgs } from "@payloadcms/db-postgres";

// Only the database default changes. Existing users and their roles are untouched.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    DO $$
    DECLARE current_default text;
    BEGIN
      SELECT column_default INTO current_default
        FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'users'
          AND column_name = 'role' AND is_nullable = 'NO';
      IF current_default IS DISTINCT FROM '''admin''::enum_users_role'
        AND current_default IS DISTINCT FROM '''editor''::enum_users_role' THEN
        RAISE EXCEPTION 'Unexpected users.role default; refusing least-privilege migration';
      END IF;
      ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'editor'::enum_users_role;
    END $$;
  `);
}

// Only for explicit rollback of the migration, not needed by old app binaries.
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'admin'::enum_users_role;`);
}
