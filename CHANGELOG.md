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

## v0.5.4 (2026-12-02)

### Chore

- **deps**: bump js-yaml to 5.5.0 and the dev-deps group, rebuild dist (#55)
- **deps**: bump github/codeql-action/init from 4.37.1 to 4.39.5 (#44)
- **deps**: bump commitizen from 4.19.2 to 4.20.1 in /scripts (#49)
- **deps**: bump actions/setup-node from 7.0.0 to 7.1.0 (#46)
- **deps**: bump actions/checkout from 6.0.2 to 7.0.1 (#43)

## v0.5.3 (2026-12-01)

### Fix

- reject nested and case-colliding credential file paths during input parsing (#54)

## v0.5.2 (2026-11-30)

### Fix

- reject reserved and duplicate credential file paths during input parsing (#53)

## v0.5.1 (2026-11-30)

### Fix

- fail on bad credential file settings even with allow-failure (#52)

## v0.5.0 (2026-11-30)

### Feat

- add allow-failure input for break-glass bypass (#50)

### CI

- build release notes from commit subjects (#51)

## v0.4.0 (2026-11-30)

### Feat

- support v2 workload identity credentials with client-id (#40)

### Fix

- restore the canonical Apache-2.0 text (#34)

### Chore

- **deps**: update dependencies within current majors (#35)

### CI

- release automatically on push to main (#36)

### Test

- add acceptance tests against a live Keycard zone (#38)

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
