# Agent Profiles CLI - Product Requirement Document

## 1. Overview & Vision

**Agent Profiles** is a CLI utility designed to manage separate configuration "profiles" for LLM-based coding agent tools (such as Claude Code, OpenCode, and AmpCode).

As developers work across multiple clients, projects, or contexts (e.g., "Work", "Personal", "Open Source"), they require isolated configurations for their AI agents—different API keys, distinct memory/history, specific custom commands, and unique instructions.

Currently, most agent tools default to a single global configuration in `~/.config/` or `~/.`, making context switching painful and error-prone. This tool solves that by leveraging **directory-scoped environment variables** (via `direnv`) to automatically switch agent configurations based on the current project directory.

## 2. Core Concepts

### 2.1 Profile-Centric Architecture

Instead of managing tools individually, we manage **Profiles**. A "Profile" is a named collection of configurations for a specific agent.

- A profile is a directory on the filesystem.
- It contains all standard config files expected by that agent (e.g., `config.json`, `commands/`, `memory/`).
- It contains a special `.envrc` file that exports the necessary environment variables to tell the agent tool "Look for your config HERE, not in the default location."

### 2.2 Local-First Switching

The primary mechanism for activation is **Local**.

- Users "set" a profile for a specific project repository.
- This creates a `.envrc` file in the project root.
- This project `.envrc` uses `source_env` to load the profile's specific environment settings.
- Result: `cd my-project` -> automatically activates the "Work" profile for Claude Code.

### 2.3 Supported Tools (MVP)

The system is designed to support any tool that respects `XDG_CONFIG_HOME` or tool-specific config path environment variables.

| Agent Tool      | Config Env Var        | XDG Compliant? | Note                              |
| :-------------- | :-------------------- | :------------- | :-------------------------------- |
| **Claude Code** | `CLAUDE_CONFIG_DIR`   | Partial        | Recent versions support this var. |
| **OpenCode**    | `OPENCODE_CONFIG_DIR` | Yes            | Explicitly supported.             |
| **AmpCode**     | `XDG_CONFIG_HOME`     | Yes            | Uses standard XDG paths.          |

## 3. Technical Architecture

### 3.1 File Structure

All data lives in `~/.config/agent-profiles/`.

```text
~/.config/agent-profiles/
├── config.json                     # Registry of supported tools & metadata
├── claude/                         # Namespace for Claude Code profiles
│   ├── default/                    # Profile: "default"
│   │   ├── .envrc                  # exports CLAUDE_CONFIG_DIR=$PWD
│   │   ├── meta.json               # { "name": "default", "created": "..." }
│   │   └── [config.json, etc.]     # Actual Claude config files
│   └── work-client-a/              # Profile: "work-client-a"
│       ├── .envrc
│       └── ...
└── opencode/                       # Namespace for OpenCode profiles
    ├── default/
    │   └── ...
    └── personal/
        └── ...
```

### 3.2 The `meta.json` Schema

Placed inside each profile directory.

```json
{
  "name": "work-client-a",
  "agent": "claude",
  "description": "Configuration for Client A projects",
  "created_at": "2026-01-14T10:00:00Z"
}
```

### 3.3 The Profile `.envrc`

Placed inside each profile directory. This file is "sourced" by projects.

```bash
# ~/.config/agent-profiles/claude/work-client-a/.envrc
export CLAUDE_CONFIG_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
```

### 3.4 Technology Stack

- **Language**: TypeScript (Node.js)
- **CLI Framework**: [clack](https://github.com/bombshell-dev/clack) (for interactive UIs) + [commander](https://www.npmjs.com/package/commander) or [cac](https://github.com/cacjs/cac)
- **Shell Integration**: `direnv` (Required dependency)

## 4. User Workflows & Commands

### 4.1 Setup

Initialize the system.

```bash
agent-profiles setup
```

1. Checks for `node` and `direnv`.
2. Creates `~/.config/agent-profiles/` structure.
3. Generates default `config.json`.
4. (MVP) Creates a "default" profile for each supported tool.

### 4.2 Listing Profiles

See what's available.

```bash
agent-profiles list [agent]
```

- Displays a list of profiles.
- If `agent` argument is omitted, lists all agents and their profiles.

### 4.3 Creating a Profile

Create a new isolated configuration.

```bash
agent-profiles add <agent> [name]
```

- **Interactive**: Asks for name if not provided.
- Creates directory `~/.config/agent-profiles/<agent>/<name>`.
- Generates `meta.json`.
- Generates `.envrc` pointing to that directory.

### 4.4 Editing a Profile

Modify the configuration manually.

```bash
agent-profiles edit <agent> <name>
```

- Opens the profile directory in the user's default `$EDITOR` (or prints path if editor not set).
- Allows user to manually tweak `config.json`, add memory files, etc.

### 4.5 Switching / Activating (Local)

Bind a profile to the current directory.

```bash
agent-profiles set <agent> [name]
```

- **Interactive**: Shows list of profiles for `<agent>`.
- **Action**:
  1. Checks if `./.envrc` exists in current directory.
  2. If not, creates it.
  3. Appends/Updates the `source_env` line:
     `source_env ~/.config/agent-profiles/<agent>/<name>/.envrc`
  4. Run `direnv allow` (optional convenience, or prompt user).

## 5. MVP Scope

For version 1.0, we focus strictly on the "Local Directory" use case.

**In Scope:**

- TypeScript CLI scaffold.
- `setup`, `list`, `add`, `edit`, `set` commands.
- Support for `claude` (Claude Code) and `opencode`.
- `.envrc` file generation.

**Out of Scope (v1.0):**

- Global profile switching (shell rc modification).
- Profile cloning/duplication.
- Profile deletion.
- Automated testing of the agent tools themselves (we assume the env vars work).
- `amp` (AmpCode) support (until verified).

## 6. Future Roadmap

- **Global Switching**: Add `-g` flag to `set` command to update a global `~/.config/agent-profiles/<agent>/active` pointer.
- **Cloning**: `agent-profiles clone <agent> <source> <dest>` to duplicate config.
- **Import**: Ability to import an existing `~/.config/opencode` folder into a managed profile.
- **Validation**: `agent-profiles validate` to spawn the tool and verify it sees the config.
