# ArchenFrame™ Guardian Community Edition — CE04.0
**Community Edition — see root LICENSE and NOTICE for licensing and attributions.**

A domain-first, read-only synthetic critical-infrastructure diagnostic and resilience demonstration across power, banking, water/SCADA, telecommunications, industry/supply chain and their combined environment. The app provides 90 catalogue entries, 15 original diagnostic controls, regulatory-informed advisory previews, exact curvature/CCP evidence and the owner-reported Lean audit. Disturbance detection is not attack attribution. The demonstration does not monitor live equipment, deliver automatic email, control systems or determine regulatory compliance.

## Start here (Mac)
Extract the ZIP into your home directory; this project is intentionally separate from `ArchenFrame-CSP-Evaluation`.

    cd "$HOME/ArchenFrame-Guardian-Community"
    python3 scripts/preflight.py

The preflight runs the actual 180 catalogue evaluations, 90 prior scenario evaluations, interface harnesses, compares frozen mathematical/proof files, builds a strict allowlist into `dist-review/`, and checks local HTTP assets. Expected last line:

    CE04_LOCAL_PREFLIGHT_PASSED

It also writes a source SHA-256 digest and local build receipt. No external publishing is performed. Preview the deployment build:

    python3 -m http.server 8769 --bind 127.0.0.1 --directory dist-review

Open http://127.0.0.1:8769/ in your own browser. Accept all five industry selections, first-position catalogue buttons, combined five-domain scenarios, telemetry-gap behavior, full email preview, download actions, mathematics, advanced commissioning and Home navigation. The actual browser/compose acceptance must be confirmed by the owner; an HTTP/DOM test does not replace it. Stop with Control-C.

## Cloudflare preparation (optional dry run only)
Cloudflare Workers Static Assets is the recommended Static site target. This project has **no Worker script, bindings, API routes, D1, secrets or live connectors**. The proposed separate names are:

- `archenframe-guardian-community-review` — dry-run/local review; workers.dev and preview URLs disabled.
- `archenframe-guardian-community` — eventual owner-approved public static site, separate from the controlled evaluation.

If Wrangler is not already installed on your Mac, install it locally or run it via `npx` and review the package version/prompt. From the project root, after preflight:

    npx wrangler deploy --dry-run --config wrangler.review.jsonc --outdir .wrangler/dry-run-review

**Do not omit --dry-run in this stage.** The review config has no public routes, but it is not a substitute for authorization or a private-access system. No custom domain or existing Worker route is configured. No account IDs or credentials are embedded. In Cloudflare, verify the new proposed public Worker name is unused before eventual deployment. Disable automatic script injection/analytics for the evaluation if it conflicts with the application CSP.

Official reference: https://developers.cloudflare.com/workers/static-assets/get-started/ and https://developers.cloudflare.com/workers/wrangler/commands/workers/

## GitHub private staging (only when ready)
Review the files before uploading anywhere. Do not use the existing controlled evaluation repository. Create a fresh independent Git repository (no old history):

    git init -b main
    git add .
    git diff --cached --stat
    git commit -m "CE04: domain-specific Guardian evaluation release candidate"
    gh auth status
    gh repo create ArchenFrame-Guardian-Community --private --source=. --remote=origin --push

If that repository name is already used in your account, stop and choose a new private repository name; do not force push or reuse the controlled repository. If GitHub CLI is unavailable, create a NEW private repository on GitHub and follow its instructions to add the new remote and push. GitHub verification workflow executes tests only, with read-only repository permissions and no deployment secret or deploy step. Keep the repository **private** until the owner clears public source rights and notices. Review the entire staged diff before pushing.

Official reference: https://cli.github.com/manual/gh_repo_create

## Public Apache 2.0 release gate (do not execute before owner approval)
No operative LICENSE or NOTICE exists in the initial preparation package. The license in `licensing/` is a reference template, not a grant. The owner should review `licensing/SOURCE_PROVENANCE.md`, confirm exact copyright holder, rights to license all included code/proofs/material, third-party notices and browser acceptance.

After successful preflight, copy `release.approval.example.json` to `release.approval.json`. Complete it with the **exact current source SHA-256 digest from preflight**, exact copyright holder, genuine owner decisions for each approval field, and the correct third-party notice text. The local approval file is ignored by Git. It does not constitute a signature or legal determination by itself.

When this is actually approved, run:

    python3 scripts/build.py --public

This verifies all approval flags, exact source digest, and the successful preflight receipt. Only then does it generate `dist/` and final root `LICENSE` and `NOTICE`. The public output updates the interface's private-release wording and includes LICENSE/NOTICE downloads. Source rights and notices still remain the actual owner's responsibility. Commit final LICENSE and NOTICE before making the new repository public. Do not commit private approval or build receipts.

When the owner explicitly approves *publication*, run:

    bash scripts/deploy_public.sh --confirm-public-deployment

This reruns preflight, checks the approval digest, prepares the approved static assets, performs a Wrangler public-target dry run, then requests a second explicit typed confirmation to deploy. Verify account and Worker target at the prompt. No custom domain is configured. After deployment, use the returned real workers.dev URL to verify headers, navigation and all major flows before announcing; do not guess the host. If using Workers Builds later, connect only the new repository after publication is approved.

## Included source and test evidence
- `app/`: CE04 source, advanced workbench, tests, catalogue results and Lean proof/audit evidence; no previous controlled evaluation service or private deployment files.
- `scripts/`: allowlist, build, preflight, publisher safeguards.
- `licensing/`: pending Apache 2.0 reference and provenance review.
- `wrangler.jsonc` and `wrangler.review.jsonc`: distinct release and review configurations.
- `.github/workflows/verify.yml`: verification-only GitHub Actions workflow.

Results from CE04: 180 new profile/case evaluations; 65/65 modeled symptoms flagged by GCP10 (64 exact-only), 26 data-quality cases correctly withheld, and 89 attack-specific telemetry gaps deliberately not assessed. 2,160 nominal reference readings produced no priority/advisory. 10,593 catalogue assertions, 4,327 original snapshot checks, 191 UI interaction checks plus advanced interface checks. These are deterministic synthetic fixtures, not independent field results or vendor comparisons. The 28-theorem owner-reported Lean audit is preserved; it is not a new compile or proof of complete software behavior. Live telemetry and automatic alert sending are not present in this static project.
