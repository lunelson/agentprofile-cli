# agentprofile-cli

Manage configuration profiles for LLM agent tools via direnv.

## Install

```sh
npm install -g agentprofile-cli
```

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

### Quick Start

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
