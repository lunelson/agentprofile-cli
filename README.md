# agentprofile-cli

Manage per-project configuration profiles for LLM agent tools (e.g. Claude Code, OpenCode) via `direnv`.

## Why this tool exists

Some agent tools support reading their configuration from an environment-variable-defined directory (e.g. `CLAUDE_CONFIG_DIR`, `OPENCODE_CONFIG_DIR`). That makes it possible to maintain multiple isolated “profiles” (work/personal/client) on the same machine.

You *can* set these env vars inline when running a single command, but that approach breaks down quickly:

- **Interactive workflows**: tools often run as long-lived interactive sessions; you want the env var set for the whole session.
- **Subprocesses**: tools may spawn child processes that need the same environment.
- **Multiple terminals**: you don’t want to remember which terminal has which profile.
- **Per-project switching**: you want “enter repo → correct profile is active” automatically.

This CLI makes profiles easy to create/manage, and uses `direnv` so profile selection is scoped to a directory tree.

## Why `direnv`

`direnv` is a well-known, shell-integrated way to manage per-directory environment. It provides:

- **Automatic load/unload** of environment variables when you `cd` in/out of a project
- **A security model** (`direnv allow`) so changes to `.envrc` must be explicitly trusted
- **Shell-agnostic behavior** (zsh, bash, fish, etc.)

Agentprofile writes a small bootstrap block into your project’s `.envrc`, and keeps the per-agent exports in a tool-generated file.

## How it works (files it manages)

In the project directory where you run `agentprofile set …`, it creates/updates:

- `./.envrc` — contains a small `agentprofile` bootstrap block
- `./.envrc.agentprofile` — tool-generated file containing per-agent export blocks

Only the section between `### agentprofile:begin` and `### agentprofile:end` in `.envrc` is owned by this tool.

## Prerequisites

- Node.js >= 20
- `direnv` installed and hooked into your shell

Install `direnv` however you prefer (for example on macOS: `brew install direnv`).

Then ensure your shell is set up per the official docs: https://direnv.net/

## Install

```sh
npm install -g agentprofile-cli
```

## Quickstart

```sh
# 1) Create the global config/content directories (and verify direnv is installed)
agentprofile setup

# 2) Create profiles
agentprofile add claude work
agentprofile add opencode personal

# 3) In a project directory, activate a profile (writes .envrc and .envrc.agentprofile)
cd /path/to/your/repo
agentprofile set claude work --allow

# 4) Later, switch/unset
agentprofile set claude personal --allow
agentprofile unset claude --allow
```

## Troubleshooting & advice

### “Nothing happens when I `cd`” (direnv hook not loaded)

If your shell isn’t hooked into `direnv`, `.envrc` won’t be evaluated automatically.

- Confirm `direnv` is installed: `direnv --version`
- Follow the official shell hook instructions: https://direnv.net/
- After enabling the hook, re-enter the directory (or run `direnv reload`)

### “Variables didn’t change” (forgot to allow)

Whenever `.envrc` changes, `direnv` requires an explicit trust step:

- Run `direnv allow` in the project directory
- Or use `--allow` on commands that modify `.envrc`/`.envrc.agentprofile`:
  - `agentprofile set … --allow`
  - `agentprofile unset … --allow`

### I already have a `.envrc`

That’s fine: agentprofile only owns the section between `### agentprofile:begin` and `### agentprofile:end`.

- Keep your existing `.envrc` content outside that block
- If you manually `export` the same env var elsewhere (e.g. `CLAUDE_CONFIG_DIR`), the last assignment wins

### What should I commit?

This is project/team-dependent, but common patterns are:

- Commit `./.envrc` (it’s typically small; agentprofile’s block just watches and sources `./.envrc.agentprofile`)
- Treat `./.envrc.agentprofile` as **generated**:
  - It uses `$HOME` when it can, but may still be machine-specific if you override `AGENTPROFILE_CONFIG_DIR`/`AGENTPROFILE_CONTENT_DIR`
  - If your team shares one convention, committing it may be OK
  - Otherwise, add it to `.gitignore` and have each developer run `agentprofile set …` locally

### Debug checklist

When things look wrong, these checks usually pinpoint the issue quickly:

1. **Confirm `direnv` is actually running for this directory**
   - Re-enter the directory (or run `direnv reload`)
2. **Inspect the files**
   - `./.envrc` should contain the `agentprofile` bootstrap block:
     - `watch_file .envrc.agentprofile`
     - `source_env_if_exists .envrc.agentprofile`
   - `./.envrc.agentprofile` should contain blocks like:
     - `### agentprofile:begin claude`
     - `export CLAUDE_CONFIG_DIR="..."`
3. **Verify the env vars are present**
   - `echo $CLAUDE_CONFIG_DIR`
   - `echo $OPENCODE_CONFIG_DIR`
4. **Check for conflicts**
   - Ensure you aren't exporting the same variable elsewhere in `.envrc` (outside the managed block) or in your shell rc files.
5. **Use `direnv` to run a command in the directory env**
   - `direnv exec . env | grep -E '^(CLAUDE_CONFIG_DIR|OPENCODE_CONFIG_DIR)='`

### Removing agentprofile from a repo

If you want to stop using agentprofile in a given project:

1. Remove the tool-managed blocks:
   - Delete the `### agentprofile:begin …` / `### agentprofile:end …` blocks from `./.envrc.agentprofile`
   - Delete the bootstrap block between `### agentprofile:begin` / `### agentprofile:end` from `./.envrc`
2. Optionally delete the generated file:
   - Remove `./.envrc.agentprofile`
3. Re-allow the new `.envrc` state:
   - Run `direnv allow`

Tip: you can also `agentprofile unset <agent> --allow` to remove individual agent blocks from `./.envrc.agentprofile` (it does not remove the bootstrap block in `./.envrc`).

## Default configuration/content layout

By default, configuration and content live under your XDG config directory:

- Default config dir: `~/.config/agentprofile/` (or `$XDG_CONFIG_HOME/agentprofile/`)
- Default content dir: **same as config dir**

Profiles are stored under:

```
~/.config/agentprofile/
├── config.json
├── claude/
│   ├── .gitignore
│   └── <profile>/
│       └── meta.json
└── opencode/
    ├── .gitignore
    └── <profile>/
        └── meta.json
```

### Overrides

- `AGENTPROFILE_CONFIG_DIR` — override where `config.json` lives
- `AGENTPROFILE_CONTENT_DIR` — override where profile content directories live
- `config.json` supports `contentDir` (absolute or relative to `configDir`)

## Usage

```sh
agentprofile --help
```

## Development

### Scripts

| Script                 | Description                                |
| ---------------------- | ------------------------------------------ |
| `npm run build`        | Compile TypeScript to `dist/`              |
| `npm run typecheck`    | Type-check without emitting files          |
| `npm run start`        | Run CLI directly via tsx (no build needed) |
| `npm run test`         | Run tests with Vitest                      |
| `npm run test:watch`   | Run tests in watch mode                    |
| `npm run lint`         | Lint source files with ESLint              |
| `npm run lint:fix`     | Lint and auto-fix issues                   |
| `npm run format`       | Format all files with Prettier             |
| `npm run format:check` | Check formatting without writing           |

### Dev quick start

```sh
# Install dependencies
npm install

# Run in development
npm run start -- --help

# Build for production
npm run build

# Run all checks (what CI runs)
npm run format:check && npm run lint && npm run typecheck && npm run test
```

## License

MIT
