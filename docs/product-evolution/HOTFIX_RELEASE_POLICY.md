# Narrow independent hotfix release policy

This is an explicit alternative to the unchanged reviewed closeout branch policy, not a general release override. It requires separate owner approval for production execution, independent acceptance of the exact target and all existing backup, restore, QA, smoke and rollback gates. Never use it for planned roadmap rollups or owner-media import.

## Fixed reviewed product profiles

| Profile | Exact reviewed from | Exact reviewed to |
| --- | --- | --- |
| media-metadata | 6680fbc0353c1b0f55aa2479a7d765a908b5f965 | e7bf042a1a39a088d088392a25c80368b3ad1b47 |
| media-static (combined) | 6680fbc0353c1b0f55aa2479a7d765a908b5f965 | c768e59a3d9c66f4e36287d3ea665693884d8ce5 |
| media-static (metadata already live) | e7bf042a1a39a088d088392a25c80368b3ad1b47 | c768e59a3d9c66f4e36287d3ea665693884d8ce5 |
| crm-review | 6680fbc0353c1b0f55aa2479a7d765a908b5f965 | e27f3d8f3fe0bf40dfe86a92c897d520f4402917 |

The current clean source must be on task/hotfix-release-PROFILE-YYYYMMDD and directly descend via a small linear no-merge chain from the exact approved current live commit. The product raw diff is compared with the reviewed old/new blob identities, modes, statuses and paths; unrelated changes are denied even if subsequently reverted. The baseline must be available locally, as must the reviewed reference commits. The initial policy installation is exactly one final separate commit on four named policy/runner/test/doc paths. Its exact SHA must be independently reviewed. Once installed in the baseline, any changes to those files are forbidden by these product profiles.

## Explicit operator commands

From the reviewed isolated worktree using the established Linux runtime:

    node scripts/release-external.mjs --hotfix media-static --sha EXACT_TARGET --expected-current-sha EXACT_CURRENT_LIVE --build-only
    node scripts/release-external.mjs --hotfix media-static --sha EXACT_TARGET --expected-current-sha EXACT_CURRENT_LIVE --build-only --execute
    node scripts/release-external.mjs --hotfix media-static --sha EXACT_TARGET --expected-current-sha EXACT_CURRENT_LIVE --qa-artifact --execute
    node scripts/release-external.mjs --hotfix media-static --sha EXACT_TARGET --expected-current-sha EXACT_CURRENT_LIVE --deploy-artifact --execute

The first command is planning; the remaining execution commands require the corresponding approval and normal operational readiness. Reuse the exact target, baseline and profile. Manifest sourceSnapshot.productionSha and commitSha, plus the hotfix profile/branch/reviewed-pair/product-diff hash, must match. A hotfix manifest cannot be deployed through ordinary mode. Before media-static deployment independently verify legacy asset registration, active Nginx routing/cache behavior, and canonical SITE_URL/PORT. Retain the original accepted product tests and exact runner evidence. Perform post-release public-only smoke according to the release-specific acceptance plan.

For CRM review containment after media release, create a new isolated worktree directly at the verified current live commit (with installed policy), named task/hotfix-release-crm-review-YYYYMMDD. Cherry-pick the exact accepted containment commit e27f3d8f3fe0bf40dfe86a92c897d520f4402917. Do not mask conflicts or change unrelated files. Exact reviewed old/new blob comparison must still pass. Run independent synthetic containment acceptance at that exact new SHA, with no real contacts or external outbound email. Use the same commands with crm-review and the actual new live baseline and accepted target. This disables automatic review emails and requires separate production approval; internal closing and owner lead alerts remain intact. New profile or tooling changes require new review.

## Drift and recovery

Before any push, the live health must report clean, complete artifact identity and equal the exact remote production branch and expected-current SHA. Both live and remote already equal target is an exact no-op, not permission to release another revision. The existing deployment lock is held before hotfix push. Push is ordinary non-force fast-forward. Git protects the advertised old ref at update, and the runner verifies actual porcelain old/new identities and re-reads live/remote at deployment boundaries. Without force-with-lease or a server-side expected-old hook the separate pre-read versus push advertisement is not one atomic comparison; unexpected old-ref summary always stops before artifact deployment. There is no force, automatic retry, or automatic remote recovery. The only allowed remote-target/live-baseline divergence is inside the same run after its verified push. If the process fails after push or production rollback, stop and inspect; do not override expected-current, rebase live or force remote. Explicit recovery requires independent approval. Existing backup, staging, migration, activation, smoke and rollback stages remain in effect.

The ordinary closeout source branch and normal artifact policies remain unchanged.
