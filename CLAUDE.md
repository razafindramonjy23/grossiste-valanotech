# CLAUDE.md

This file gives Claude Code the repo-specific context it should not have to rediscover.

## Project

- Node.js package.
- Built with: React, Next.js.

## Package manager

- Use `pnpm` for this workspace. The lockfile is `pnpm-lock.yaml`.
- Run package scripts with `pnpm run <script>`.

## Commands

```bash
```

No linter, formatter, test runner is configured.

## Architecture

- Project: demo-grossiste-ppn.

## Key Conventions

- Components use JSX/TSX; prefer functional components.

## Comment style

- Never place comments on the first two lines of a source file; start with imports or declarations.
- Prefer concise section headings such as `// ── Constants ──` or a three-line banner for major sections so files remain easy to scan.
- Use JSDoc blocks only when an API, intent, edge case, or constraint needs explanation; do not restate the code.

## Caveats

- No linter detected — no `lint` script, no ESLint config.
- No test runner configured — no `test` script or test config found.
- No formatter detected — no Prettier config or format script.

## Boundaries

- Prefer existing local patterns and helper APIs before adding new abstractions.
- Keep generated, packaged, and runtime asset boundaries intact; do not move files across host/webview ownership without updating build and packaging config.

## Claude Code workflow

- For broad or uncertain changes, explore first and propose a plan before editing.
- Prefer focused verification commands while iterating, then run the full gate before finishing.
- Keep this file concise; move shared agent instructions to `AGENTS.md` if that file is added later.
