# Changelog

All notable changes to `gha-keycard-auth` will be documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

This is a 0.x release line — the API may change between minor versions per
[SemVer §4](https://semver.org/spec/v2.0.0.html#spec-item-4). Pin to a
40-character commit SHA for any non-experimental use
(`uses: keycardai/gha-keycard-auth@<sha> # v0.1.0`). Resolve the SHA for a
given release via its git tag, e.g. `git rev-parse v0.1.0`, or from the
GitHub release page.

## v0.4.0 (2026-11-30)


- ci: release automatically on push to main (#36)
- * ci: release with commitizen on push to main
- - Pin Commitizen and release actions with scoped GitHub App credentials.
- Bump npm versions and incremental changelog entries from conventional commits.
- Push immutable tags atomically and retry races from fresh main.
- Publish SHA-pinned release notes and test release behavior.
- Document automated releases and conventional PR titles.
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * feat: add client-id input for v2 workload identity credentials
- - Send the optional trimmed client ID only to Keycard STS.
- Accept custom OIDC audiences while preserving token endpoint validation.
- Cover legacy request bytes, custom audiences, and provider hop isolation.
- Document v2 credentials and rebuild the action bundle.
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * fix: refuse redirects on the STS token exchange
- - Reject redirects before they can forward the GitHub client assertion.
- Restore the H2 tag and document its origin-check and no-redirect enforcement.
- Test redirect rejection options and rebuild the action bundle.
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * fix: publish missing release for the latest tag
- - Recover the latest version-sorted tag release before checking for a bump.
- Read release notes from the tagged changelog without dirtying the checkout.
- Cover recovery with newer main commits and before another release.
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: document release token trust boundary
- - Explain reviewed-main execution and App ruleset bypass.
- Document token scope, step isolation, and disabled checkout credentials.
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: add acceptance tests against a live Keycard zone
- - Ensure persistent v1 and v2 credentials through the Management API
- Test the v1 exchange supported by main
- Document service account and endpoint configuration
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: cover v2 credentials in acceptance tests
- - Exercise custom and default v2 audiences alongside the v1 exchange
- Require the custom credential exchange to fail without its audience
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: run acceptance helper tests with vitest
- - Use the repository test runner for acceptance helper suites
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: run acceptance helper tests with vitest
- - Use the repository test runner for acceptance helper suites
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: use production endpoint and zone for acceptance tests
- - Authenticate with form client credentials at the provider token endpoint
- Use root Management API paths and the fixed production acceptance zone
- Test endpoint defaults, overrides and token request failures
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: only modify acceptance-owned zone objects
- - Reuse existing GitHub providers without patching them
- Require ownership markers before updating applications and resources
- Adopt only exact legacy acceptance fixtures with empty descriptions
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: serialize acceptance runs per zone and skip Dependabot
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * docs: describe v2 acceptance checks
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * docs: document audience default
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: run acceptance tests on Dependabot PRs
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: run acceptance tests on Dependabot PRs
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: create per-run acceptance fixtures and sweep stale ones
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: create per-run acceptance fixtures and sweep stale ones
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: release dependency updates that change dist
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: align release and changelog with go-sdk
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: release through a bump PR
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: test release scripts
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: stream acceptance pagination data into jq
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: drop release workflow from the ID-945 branch
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: copy the go-sdk release flow
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: release dependency bundles and move major tags
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: document the release token boundary
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: isolate release preparation from credentialed pushes
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: define explicit zero-major release increments
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: preserve historical changelog entries during bumps
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * docs: keep major release tags outside tag protection
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: require verified release bundle files
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: use a single hash-locked release job
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * docs: require Workflows write for the release App
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: limit release job GITHUB_TOKEN to read access
- - The App token performs every write, so the default token needs only read access.
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: publish a GitHub release for each version tag
- The repo has published a GitHub release for every version so far. Create one after the tags land, using the version's changelog section, and skip it when it already exists so a rerun repairs it.
- * fix: keep body headings in release notes
- - End a version's notes at the next version heading, not at any level-two heading.
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: include all breaking changes in release notes
- - Include breaking subjects and both breaking footer forms in changelogs.
- Verify breaking chore and docs entries with real Commitizen.
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: include root lockfile versions in release commits
- - Stage only root package-lock versions through a Commitizen pre-bump hook.
- Test committed lockfile versions, unchanged dependencies, and clean skips.
- Document the lockfile hook in the release process.
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- ---------
- Co-authored-by: devin-ai-keycard <devin-ai@keycard.ai>
Co-authored-by: Benjamin Boudreau <boudreau.benjamin@gmail.com>
Co-authored-by: Larry Osakwe <>
- fix: restore the canonical Apache-2.0 text (#34)
- LICENSE was not the Apache-2.0 license. Its operative text, sections 1
through 9, differed from canonical across 22 lines. Section 6 read "except
as required for describing the origin of the Work" where canonical reads
"except as required for reasonable and customary use in describing the
origin of the Work", and section 9 was rewritten. GitHub still detected the
file as apache-2.0, so this was less visible than it was wrong.
- Replace it wholesale rather than patch each hunk: the canonical text either
matches byte for byte or it does not.
- The trademark notice that was appended inside LICENSE moves to
TRADEMARKS.md, and the copyright line moves to NOTICE, where Apache-2.0
section 4(d) puts it. Keeping that text out of LICENSE is what lets the
file stay byte-identical to canonical.
- The trademark policy here is the standard wording used across the other
repositories, which differs slightly from the text it replaces: it refers
to "the applicable open source license" rather than naming Apache-2.0.
- Co-authored-by: Claude Opus 5 <noreply@anthropic.com>
- feat: support v2 workload identity credentials with client-id (#40)
- * ci: release with commitizen on push to main
- - Pin Commitizen and release actions with scoped GitHub App credentials.
- Bump npm versions and incremental changelog entries from conventional commits.
- Push immutable tags atomically and retry races from fresh main.
- Publish SHA-pinned release notes and test release behavior.
- Document automated releases and conventional PR titles.
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * feat: add client-id input for v2 workload identity credentials
- - Send the optional trimmed client ID only to Keycard STS.
- Accept custom OIDC audiences while preserving token endpoint validation.
- Cover legacy request bytes, custom audiences, and provider hop isolation.
- Document v2 credentials and rebuild the action bundle.
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * fix: refuse redirects on the STS token exchange
- - Reject redirects before they can forward the GitHub client assertion.
- Restore the H2 tag and document its origin-check and no-redirect enforcement.
- Test redirect rejection options and rebuild the action bundle.
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * fix: publish missing release for the latest tag
- - Recover the latest version-sorted tag release before checking for a bump.
- Read release notes from the tagged changelog without dirtying the checkout.
- Cover recovery with newer main commits and before another release.
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: document release token trust boundary
- - Explain reviewed-main execution and App ruleset bypass.
- Document token scope, step isolation, and disabled checkout credentials.
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: add acceptance tests against a live Keycard zone
- - Ensure persistent v1 and v2 credentials through the Management API
- Test the v1 exchange supported by main
- Document service account and endpoint configuration
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: cover v2 credentials in acceptance tests
- - Exercise custom and default v2 audiences alongside the v1 exchange
- Require the custom credential exchange to fail without its audience
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: run acceptance helper tests with vitest
- - Use the repository test runner for acceptance helper suites
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: run acceptance helper tests with vitest
- - Use the repository test runner for acceptance helper suites
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: use production endpoint and zone for acceptance tests
- - Authenticate with form client credentials at the provider token endpoint
- Use root Management API paths and the fixed production acceptance zone
- Test endpoint defaults, overrides and token request failures
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: only modify acceptance-owned zone objects
- - Reuse existing GitHub providers without patching them
- Require ownership markers before updating applications and resources
- Adopt only exact legacy acceptance fixtures with empty descriptions
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: serialize acceptance runs per zone and skip Dependabot
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * docs: describe v2 acceptance checks
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * docs: document audience default
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: run acceptance tests on Dependabot PRs
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: run acceptance tests on Dependabot PRs
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: create per-run acceptance fixtures and sweep stale ones
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: create per-run acceptance fixtures and sweep stale ones
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: stream acceptance pagination data into jq
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: drop release workflow from the ID-945 branch
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * docs: use the default audience in the v2 example
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * docs: correct the audience guarantee in parseAudience
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- ---------
- Co-authored-by: devin-ai-keycard <devin-ai@keycard.ai>
Co-authored-by: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- test: add acceptance tests against a live Keycard zone (#38)
- * test: add acceptance tests against a live Keycard zone
- - Ensure persistent v1 and v2 credentials through the Management API
- Test the v1 exchange supported by main
- Document service account and endpoint configuration
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: run acceptance helper tests with vitest
- - Use the repository test runner for acceptance helper suites
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: use production endpoint and zone for acceptance tests
- - Authenticate with form client credentials at the provider token endpoint
- Use root Management API paths and the fixed production acceptance zone
- Test endpoint defaults, overrides and token request failures
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: only modify acceptance-owned zone objects
- - Reuse existing GitHub providers without patching them
- Require ownership markers before updating applications and resources
- Adopt only exact legacy acceptance fixtures with empty descriptions
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: serialize acceptance runs per zone and skip Dependabot
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * ci: run acceptance tests on Dependabot PRs
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: create per-run acceptance fixtures and sweep stale ones
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- * test: stream acceptance pagination data into jq
- Co-Authored-By: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- ---------
- Co-authored-by: devin-ai-keycard <devin-ai@keycard.ai>
Co-authored-by: Benjamin Boudreau <boudreau.benjamin@gmail.com>
- chore(deps): update dependencies within current majors (#35)
- - Update js-yaml, Vitest, and Node.js 24 types within their current majors.
- Refresh compatible transitive dependencies and clear npm audit findings.
- Pin setup-node to v7.0.0 and CodeQL to v4.37.1.
- Rebuild committed action bundles.
- Co-authored-by: devin-ai-keycard <devin-ai@keycard.ai>
Co-authored-by: Benjamin Boudreau <boudreau.benjamin@gmail.com>

## v0.3.0 (2026-05-26)

### Added

- Provider abstraction (`src/providers/`) for downstream IdP credential
  brokering. The dispatcher in `main.ts` has no per-provider knowledge;
  each provider validates its own YAML config and returns a closure that
  distributes the resulting credential. Adding a new provider is one file
  under `src/providers/` plus one line in `src/providers/index.ts`.
- `pulumi` as the first provider: the action performs a two-hop exchange
  where Keycard STS issues a zone JWT with `aud=urn:pulumi:org:<org>` and
  the action then exchanges it at Pulumi's `/api/oauth/token` (RFC 8693
  token exchange) for a Pulumi access token. Pulumi org admins configure
  a single OIDC issuer trust (the Keycard zone) instead of per-repo
  GitHub trust configs.

  ```yaml
  - uses: keycardai/gha-keycard-auth@<sha>
    with:
      zone-url: https://<id>.keycard.cloud
      credentials: |
        - resource: urn:pulumi:org:<org>
          type: pulumi
          pulumi:
            organization: <org>
  ```

## v0.2.0 (2026-05-19)

### Changed

- Action runtime bumped from `node20` to `node24`. GitHub deprecated the
  Node.js 20 runtime; default runs flip to Node.js 24 on 2026-06-02 and the
  Node.js 20 runner is removed on 2026-09-16. Self-hosted runners must have
  Node.js 24 available before pinning to a SHA at or past this release.

## v0.1.0 (2026-05-15)

First public release.

### Added

- OAuth 2.0 Authorization Server Metadata discovery (RFC 8414) against the
  configured Keycard zone (`/.well-known/oauth-authorization-server`), with
  cross-origin and scheme hardening on the discovered `token_endpoint`.
- GitHub Actions OIDC token minting via `@actions/core.getIDToken`, with the
  audience defaulting to the zone URL and an optional same-origin override.
- JWT-bearer client-assertion exchange against the Keycard STS
  `token_endpoint` (RFC 6749 client_credentials grant, RFC 7521/7523 assertion
  framing, RFC 8707 resource indicator), requesting per-credential
  `resource` URNs and optional OAuth `scope`.
- Two credential exporters:
  - `type: env` - sets an env var available to subsequent steps, masked via
    `core.setSecret` per-line so multi-line values (e.g. PEM keys) are
    redacted in their entirety. `env-name` is validated against POSIX syntax
    and a reject-list of reserved names that would hijack subsequent steps
    (`PATH`, `NODE_OPTIONS`, `LD_PRELOAD`, `JAVA_TOOL_OPTIONS`, the bash
    function namespace `BASH_FUNC_*`, the GHA/runner-controlled prefixes
    `GITHUB_*`, `RUNNER_*`, `ACTIONS_*`, `INPUT_*`, and others).
  - `type: file` - writes the credential to a file under
    `$RUNNER_TEMP/keycard-auth/` with an owner-only mode (group/world bits
    rejected), `O_NOFOLLOW | O_EXCL` to refuse following symlinks and refuse
    to clobber pre-existing files at the target, and post-step
    zero-overwrite + unlink.
- Atomic apply semantics: if any credential exchange fails, no credentials are
  exported (`orchestrate.ts`).
- Post-step cleanup driven by a `0600` manifest file inside the credentials
  root (not `core.saveState`), so a malicious intermediate step cannot direct
  cleanup to arbitrary paths. The post step independently re-validates every
  manifest entry against the credentials root.
- Secret masking for credential-shaped fields in STS responses before any
  error message is constructed.
- 10-second request timeout on discovery and exchange (`AbortSignal.timeout`).

### Security

Inline mitigation comments in `src/` document the threats this action
defends against. CodeQL analysis runs on push, PR, and weekly. Vulnerability
reports: security@keycard.ai (see `SECURITY.md`).

[0.3.0]: https://github.com/keycardai/gha-keycard-auth/releases/tag/v0.3.0
[0.2.0]: https://github.com/keycardai/gha-keycard-auth/releases/tag/v0.2.0
[0.1.0]: https://github.com/keycardai/gha-keycard-auth/releases/tag/v0.1.0
