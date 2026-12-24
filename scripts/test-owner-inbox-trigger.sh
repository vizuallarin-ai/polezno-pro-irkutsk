#!/bin/bash
set -euo pipefail
export PATH=/opt/node-22.23.5/bin:/usr/sbin:/usr/bin:/bin
root=/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Worktrees/owner-notifications-20261224
db=irkportal_owner_inbox_synthetic_20261224
test "$(runuser -u postgres -- psql -X -d postgres -Atc "select count(*) from pg_database where datname='$db'")" = 0
runuser -u postgres -- createdb "$db"
{
cat <<'SQL'
BEGIN;
CREATE TABLE public.users (id integer PRIMARY KEY, role text NOT NULL);
CREATE TABLE public.leads (id integer PRIMARY KEY, payload text);
INSERT INTO public.users VALUES (1,'admin'), (2,'editor'), (3,'developer'), (4,'admin');
SQL
python3 - "$root/payload/migrations/20261224_170000_owner_inbox.ts" <<'PY'
import sys
text=open(sys.argv[1]).read()
print(text.split('await db.execute(sql`',1)[1].split('`);',1)[0])
PY
cat <<'SQL'
INSERT INTO public.leads VALUES (10,'synthetic event');
DO $$ BEGIN
 IF (SELECT count(*) FROM public.owner_lead_inbox WHERE lead_id=10) <> 2 THEN RAISE EXCEPTION 'exactly one event per eligible owner'; END IF;
 IF EXISTS(SELECT 1 FROM public.owner_lead_inbox WHERE owner_id IN (2,3)) THEN RAISE EXCEPTION 'editor or developer leak'; END IF;
END $$;
UPDATE public.owner_lead_inbox SET read_at=COALESCE(read_at,now()) WHERE owner_id=1 AND lead_id=10;
UPDATE public.owner_lead_inbox SET read_at=COALESCE(read_at,now()) WHERE owner_id=1 AND lead_id=10;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.owner_lead_inbox WHERE read_at IS NULL) <> 1 THEN RAISE EXCEPTION 'ack per owner'; END IF;
END $$;
SAVEPOINT lead_rollback;
INSERT INTO public.leads VALUES (11,'rollback');
ROLLBACK TO SAVEPOINT lead_rollback;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.owner_lead_inbox WHERE lead_id=11) THEN RAISE EXCEPTION 'orphan notification'; END IF;
END $$;
DELETE FROM public.leads WHERE id=10;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.owner_lead_inbox) THEN RAISE EXCEPTION 'lead deletion cascade'; END IF;
END $$;
ROLLBACK;
SELECT 'OWNER_INBOX_TRIGGER_PASS';
SQL
} | runuser -u postgres -- psql -X -v ON_ERROR_STOP=1 -d "$db"
