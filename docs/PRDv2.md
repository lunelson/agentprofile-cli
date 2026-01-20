# Agent Profiles CLI — PRD v2 (Implementation Plan)

This document supersedes `PRD.md` as the _current_ plan of record. It captures the finalized design decisions, highlights deltas vs `PRD.md`, and enumerates the concrete work remaining given what already exists in this repository.

## 0. Context

**Problem:** We want reliable, low-friction switching between isolated configuration directories for LLM agent CLIs (starting with Claude Code + OpenCode). Switching should be primarily _local to a project directory_ using `direnv`.

**Core mechanism:** In a given project directory, `agent-profiles set <agent> <profile>` should update files such that `direnv` sets the correct env var (e.g. `CLAUDE_CONFIG_DIR`) whenever the user is in that directory or any child directory.

**Key constraint:** We want a merge strategy that doesn’t destroy or tightly couple with user-authored `.envrc` logic.

## 1. Finalized Decisions (v2)

### 1.1 Central Registry

- The profile registry and managed profile contents live under a single central directory: `~/.config/agent-profiles/`.
- Profiles are named (no UUIDs) and must be unique per agent.

### 1.2 Local-First (MVP), Global Later

- MVP focuses on local switching via `direnv`.
- Global switching (`-g`) is explicitly deferred.

### 1.3 Two-file `.envrc` Strategy (Option A)

We will use a generated file and a minimal bootstrap hook:

- **User-owned:** `./.envrc` (in a repo). We modify this minimally and idempotently.
- **Tool-owned (generated):** `./.envrc.agent-profiles`. This file is fully tool-generated and can be overwritten.

The repo `.envrc` will contain a small, stable, tool-managed block that loads the generated file:

```bash
### agent-profiles:begin
watch_file .envrc.agent-profiles
source_env_if_exists .envrc.agent-profiles
### agent-profiles:end
```

The generated `.envrc.agent-profiles` will directly export env vars (no extra indirection by sourcing profile `.envrc` files):

```bash
# tool-generated; do not edit

### agent-profiles:begin claude
export CLAUDE_CONFIG_DIR="$HOME/.config/agent-profiles/claude/work"
### agent-profiles:end claude
```

### 1.4 Watching / Reload Semantics

- We watch `./.envrc.agent-profiles` so that after `agent-profiles set/unset`, the environment reload occurs on the next prompt.
- We do **not** watch the contents of the profile directories; the agent tools are responsible for reading their own config.

### 1.5 Paths

- Generated files must prefer `$HOME/...` paths (not absolute `/Users/<name>/...`) for portability and readability.

### 1.6 MVP Includes `unset`

- MVP must include an `unset <agent>` command that removes the relevant agent block from `./.envrc.agent-profiles` (and leaves any other agent blocks intact).

### 1.7 Name Validation

- Profile names must be validated with strict “slug-like” rules to avoid path traversal and filesystem issues.
  - Example allowed: `work`, `work-client-a`, `personal_2026`
  - Example rejected: `../x`, `foo/bar`, empty, whitespace-only

### 1.8 `direnv allow` ergonomics

- Add an optional confirmation/auto mode:
  - `--allow` (or `-y`) to run `direnv allow` automatically after writing files.
  - Default behavior should _not_ run `direnv allow` without user opt-in.

### 1.9 Tool Support and Validation Priority

- Target tools: `claude` and `opencode`.
- We are not fully certain `CLAUDE_CONFIG_DIR` provides complete isolation; validating Claude Code behavior is an early priority.

## 2. Data Model & File Layout (v2)

### 2.1 Central directory layout

```text
~/.config/agent-profiles/
├── config.json               # Supported agents + env var names (registry)
├── claude/
│   ├── default/
│   │   ├── meta.json
│   │   └── ...               # opaque: whatever Claude expects
│   └── work/
│       ├── meta.json
│       └── ...
└── opencode/
    └── default/
        ├── meta.json
        └── ...
```

### 2.2 Profile metadata

- Each profile must contain a `meta.json` file.
- For MVP, it is informational (name, optional description, timestamps).

Example:

```json
{
  "name": "work",
  "agent": "claude",
  "description": "Client A projects",
  "created_at": "2026-01-14T10:00:00Z"
}
```

## 3. Command Surface (v2)

### 3.1 MVP commands

- `agent-profiles setup`
- `agent-profiles list [agent]`
- `agent-profiles add <agent> [name]`
- `agent-profiles edit <agent> <name>`
- `agent-profiles set <agent> [name] [--allow|-y]`
- `agent-profiles unset <agent> [--allow|-y]`

### 3.2 Behavioral requirements

#### `set`

- Ensures `./.envrc` contains the bootstrap block (exact markers).
- Writes/updates `./.envrc.agent-profiles`:
  - Creates or replaces a per-agent block (`begin <agent>`/`end <agent>`).
  - Leaves other agent blocks intact.
  - Writes `export <ENV_VAR>="$HOME/.config/agent-profiles/<agent>/<profile>"`.
- Prompts/flags for `direnv allow`.

#### `unset`

- Removes the per-agent block from `./.envrc.agent-profiles`.
- Does not remove the bootstrap block from `./.envrc` (even if file becomes empty), unless explicitly desired in a later enhancement.
- Prompts/flags for `direnv allow`.

#### `edit`

- Should “open the directory”. For cross-platform behavior:
  - If `$EDITOR` is set: run `$EDITOR <profileDir>`
  - Else: use `open` (macOS) / `xdg-open` (Linux) / print path fallback

## 4. Delta vs `PRD.md`

### 4.1 Key changes

- **Removed per-profile `.envrc` requirement** (we no longer source profile `.envrc` files).
- Introduced **generated `./.envrc.agent-profiles`** file and a minimal `.envrc` bootstrap block.
- Added explicit `watch_file .envrc.agent-profiles` for reliable reload after `set/unset`.
- MVP now includes `unset`.
- Explicit `$HOME` path requirement.

### 4.2 Clarifications

- `direnv` only auto-loads `.envrc` (and optionally `.env` if `dotenv` is invoked). Files like `.envrc.agent-profiles` must be sourced by `.envrc`.

## 5. What Exists in the Repo Today (Baseline)

**This repository already contains** a TypeScript CLI scaffold (commander + clack) and implements:

- `setup`, `list`, `add`, `edit`, `set`

However, the current implementation diverges from v2 in important ways:

- `set` writes a direct `source_env "<absolute path>"` line into `.envrc`, rather than using a generated `.envrc.agent-profiles`.
- Replacement behavior is regex-based and can be brittle.
- Paths may be absolute (e.g. `/Users/<name>/...`) rather than `$HOME/...`.
- There is no `unset`.
- No `watch_file .envrc.agent-profiles` bootstrap.

## 6. Work To Do Now (Precise Task List)

### 6.1 PRD alignment (highest priority)

1. Update `PRD.md`-driven behavior to v2 two-file strategy:
   - Implement `.envrc` bootstrap insertion with stable markers.
   - Create/update generated `.envrc.agent-profiles`.
2. Replace regex replacement logic with marker-block manipulation.
3. Ensure all generated paths use `$HOME`.
4. Add `unset` command (MVP requirement).
5. Add strict profile name validation.

### 6.2 UX and safety improvements

6. Add `--allow` (or `-y`) flag to optionally run `direnv allow`.
7. Make file writes idempotent (running `set` repeatedly is safe and does not duplicate blocks).
8. Improve `edit` cross-platform directory opening behavior.

### 6.3 Claude Code validation (early risk reducer)

9. Define and run a minimal validation protocol for `CLAUDE_CONFIG_DIR`:
   - Establish an observable indicator that Claude is using the intended directory.
   - Document the outcome and update supported-tool claims accordingly.

## 7. Acceptance Criteria for MVP (v2)

A directory-level demo should work as follows:

1. In a new repo folder with no `.envrc`, running:
   - `agent-profiles set claude default`
     produces:
   - `./.envrc` containing the bootstrap block with markers.
   - `./.envrc.agent-profiles` containing a `claude` block exporting `CLAUDE_CONFIG_DIR` to `$HOME/.config/agent-profiles/claude/default`.

2. Running `agent-profiles set opencode default`:
   - updates `./.envrc.agent-profiles` to contain both `claude` and `opencode` blocks.

3. Running `agent-profiles unset claude`:
   - removes only the `claude` block.
   - leaves the `opencode` block intact.

4. After `--allow` (or manual `direnv allow`), a shell in that directory shows env vars match expected.

## 8. Non-goals (Explicit)

- No global switching in MVP.
- No cloning in MVP.
- No import/export in MVP.
- No promise of complete isolation for tools that don’t fully honor config-dir env vars.

## 9. Open Questions (Deferred)

- Should we support “linked profiles” (registry entries pointing to arbitrary directories) in vNext? (Conceptually approved, implementation deferred.)
- Should `unset` optionally remove the bootstrap block if `.envrc.agent-profiles` becomes empty?
