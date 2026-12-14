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

The repository has **one version** (root `package.json`), tagged `v<x.y.z>`.

1. See what changed since the last release:

   ```sh
   git describe --tags --abbrev=0 --match 'v*'        # last release (none: first)
   git diff --stat <lastTag> -- mcps core
   ```

2. Propose the version and wait. Beta: `0.x.y`; `1.0.0` only when the user says so.

   | Type | When |
   |---|---|
   | **minor** | A new MCP or tool, new behaviour, inputs that break old prompts, a setup re-run needed |
   | **patch** | Fixes, docs, small tweaks |

   > Versión: **minor** 0.1.0 → 0.2.0 · studio-pro: … · core: … · ¿La aplico?

3. Apply:
   - `npm version <x.y.z> --no-git-tag-version` at the root.
   - Root `CHANGELOG.md`, new `## <x.y.z> (YYYY-MM-DD)` at the top: one line per
     changed MCP linking to its CHANGELOG, and what changed in `core/` (with the MCPs it affects).
   - Each changed MCP's `CHANGELOG.md`: the same heading with its details; say
     when its setup must be re-run.
   - Notes in English, for people who use the MCPs. No secrets, personal data or local paths.
   - Commit `Release <x.y.z>` and `git tag v<x.y.z>`.

## 3. Push

1. `npm test` must pass. If it fails, stop and say so.
2. Show what goes out (`git log origin/main..HEAD --oneline`, anything
   uncommitted, the tag if any) and ask: *«<n> commits (+ v0.2.0) · ¿Subo?»*
3. Commit what belongs to it; don't add untracked files that aren't part of it.
4. `git push --follow-tags` as the **last, separate step**, never chained with
   the commit: the user may write "espera" at the last moment.
