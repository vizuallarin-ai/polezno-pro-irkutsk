#!/usr/bin/env bash
set -euo pipefail
echo "Disabled: IrkPortal production uses one application directory. Run scripts/cleanup-single-directory-production.mjs after live acceptance; immutable retention is no longer supported." >&2
exit 2
