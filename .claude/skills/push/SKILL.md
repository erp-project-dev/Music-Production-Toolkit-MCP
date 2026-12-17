---
name: push
description: Push music-production-mcp to GitHub, and optionally release a new version first. Use when the user asks for "push", "sube los cambios", "sube a main", or for a version/release ("saca una versión", "sube la versión", "release", "push con versión"). Never pushes automatically.
---

# Pushing music-production-mcp

Pushing to `main` publishes the project on GitHub, where people install it from.

## 1. Never push automatically

- **Don't run `git push`** unless the user explicitly asks for it in that message.
- Only a message that explicitly says **push**, **sube a main** or asks for a
  release counts. "dale", "listo", "actualízalo", "hazlo", "adelante" mean
  implement, **not** push. If in doubt, ask.
- A push requested in an earlier message doesn't authorize later changes.
- Committing or finishing a task doesn't imply pushing.

## 2. Release (only if the user asks for a version)

Versions work like an npm monorepo (no git tags):

- **The project:** root `package.json`. Root `CHANGELOG.md` lists its releases.
- **Each MCP:** its own `package.json` version and its own `CHANGELOG.md`,
  under its own numbers. Only what changed gets a new version.
- **`core/` and `site/`:** no CHANGELOG of their own; what changed in them is
  written in the root `CHANGELOG.md`.

1. See what changed since the last release (the last commit that changed the
   project's version):

   ```sh
   base=$(git log -1 --format=%h -G'"version"' -- package.json)
   git diff --stat "$base" -- mcps core site
   ```

   Each folder `mcps/<name>/` with changes gets a new version. A core change
   that changes an MCP's behaviour bumps that MCP too.

2. Propose the versions and wait. Beta: `0.x.y`; `1.0.0` only when the user says so.

   | Type | When |
   |---|---|
   | **minor** | A new MCP or tool, new behaviour, inputs that break old prompts, a setup re-run needed |
   | **patch** | Fixes, docs, small tweaks |

   The project takes the highest type among the changed packages.

   > drummer **patch** 0.1.0 → 0.1.1 (mapa EZdrummer) · el resto sin cambios · proyecto 0.1.0 → 0.1.1 · ¿La aplico?

3. Apply:
   - Each changed MCP: `version` in its `package.json`, and a new
     `## <its x.y.z> (YYYY-MM-DD)` at the top of its `CHANGELOG.md` with the
     details; say when its setup must be re-run.
   - `npm version <x.y.z> --no-git-tag-version` at the root (the project).
   - Root `CHANGELOG.md`, new `## <x.y.z> (YYYY-MM-DD)` at the top: one line per
     changed MCP, "[<name> <its version>]" linking its CHANGELOG, and what
     changed; then `core/` and `site/` changes, written right there.
   - Notes in English, for people who use the MCPs. No secrets, personal data or local paths.
   - Commit `Release <x.y.z>`: the next release compares from this commit.

## 3. Push

1. `npm test` must pass. If it fails, stop and say so.
2. Show what goes out (`git log origin/main..HEAD --oneline`, anything
   uncommitted, the release if any) and ask: *«<n> commits (+ 0.2.0) · ¿Subo?»*
3. Commit what belongs to it; don't add untracked files that aren't part of it.
4. `git push` as the **last, separate step**, never chained with
   the commit: the user may write "espera" at the last moment.
