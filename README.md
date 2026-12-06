# DevTools

**Free browser-based developer tools with a REST API and an MCP server.**

[![CI](https://github.com/montasim/devtools/actions/workflows/ci.yml/badge.svg)](https://github.com/montasim/devtools/actions/workflows/ci.yml)
[![Live app](https://img.shields.io/badge/live-devtoolsn.vercel.app-000000?logo=vercel)](https://devtoolsn.vercel.app)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow.svg)](LICENSE)
[![Support on SupportKori](https://img.shields.io/badge/support-SupportKori-ffdd00)](https://www.supportkori.com/montasim)

DevTools brings together formatters, converters, encoders, generators, network
diagnostics, and reference tools. Most transformations run locally in the browser.
Sharing, URL shortening, webhook capture, and selected network checks use server
APIs.

**[Open DevTools](https://devtoolsn.vercel.app)** · Press `Ctrl+K` or `Cmd+K`
inside the app to jump directly to a tool.

## Tool collection

| Area              | Included workflows                                                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Structured data   | JSON, XML, SVG, HTML, CSS, SQL, YAML, and CSV formatting or transformation                                                                           |
| Text and encoding | Text cleanup and diff, Base64, URL encoding, HTML entities, cURL conversion, fancy/leet text, and text art                                           |
| Generators        | UUID/ULID/NanoID, hashes, bcrypt/Argon2, RSA keys, passwords, passphrases, QR codes, sample data, and Git branch names                               |
| Network and APIs  | Request builder, header parser, WebSocket tester, CORS checker, DNS lookup, STUN/TURN checks, webhook inbox, certificate decoding, and IP/CIDR tools |
| References        | Regex, HTTP status, MIME and Content-Type, Unicode, ASCII, emoji, time zones, and cron expressions                                                   |
| Browser utilities | Code Playground, Markdown preview, PDF tools, image editing and conversion, video metadata cleaning, and email reading                               |

The task registry in [`src/features/json/tasks/registry.ts`](src/features/json/tasks/registry.ts)
is the source of truth for the tools and their tasks. The catalogue in
[`src/features/catalog/tools.ts`](src/features/catalog/tools.ts) feeds the
homepage categories, sidebar, Tools menu, and search.

## Using DevTools

### Run a local transformation

1. Open [DevTools](https://devtoolsn.vercel.app). Pick a quick action, expand a
   category, or search with `Ctrl+K` or `Cmd+K`.
2. Use **Open with a tool** on the homepage to drop a supported file or paste text
   and get a tool suggestion. You can also enter input directly in a tool.
3. Choose an operation, then copy, download, or save the result where available.
4. Star a tool to pin it in Favorites. Reopen recent results from the homepage or
   Library.

### Run a network check

1. Open the API, WebSocket, DNS, CORS, STUN/TURN, webhook, or email-domain tool.
2. Confirm that you are authorized to contact the target and that the request
   contains no secret that should be kept out of a third-party service.
3. Submit the narrowest useful request and inspect status, headers, timing, and
   response output.
4. Treat browser CORS failures and third-party lookup results as diagnostic
   evidence, not definitive proof that a service is unavailable or safe.

### Save or share work

Save keeps a result in Library on the current browser. Share creates a read-only
link that can expire or require a password. Search shared texts by title or short
link, and search shortened URLs by destination or short link. Revoke links from
their history or Library.

### Use the REST API or MCP server

Get a key from [API keys](https://devtoolsn.vercel.app/api-keys). Supported REST
operations use `POST /api/v1/tools/<tool>/<task>` with the key as a bearer token.
See the [OpenAPI specification](https://devtoolsn.vercel.app/api/v1/openapi.json)
for endpoints and request schemas.

The [MCP page](https://devtoolsn.vercel.app/mcp) provides setup for Claude, Cursor,
VS Code, and other Streamable HTTP clients. The server runs at `/api/mcp`, uses
the same key as the REST API, and provides a searchable list of MCP tool names
in the app.

## Privacy boundary

- Formatters, encoders, generators, parsers, and most reference tools process
  their current input in the browser.
- REST API and MCP requests execute on the server. Network tools such as
  WebSocket, DNS, CORS, RSS, and webhooks contact a target or server endpoint.
- Creating a share link or a shortened URL stores the submitted state in
  PostgreSQL. Password-protected shares store a password hash, but their
  content is still held server-side.
- Saved items, recent work, favorites, and preferences stay in the current browser.

Do not paste credentials, production private keys, personal data, or classified
content into a networked workflow. Inspect the destination before sending an
API or WebSocket request.

## Technology

| Area        | Technology                                                   |
| ----------- | ------------------------------------------------------------ |
| Application | TanStack Start (React 19, TanStack Router, Vite), TypeScript |
| Interface   | Tailwind CSS 4, Radix UI, cmdk, Hugeicons                    |
| Client data | Zustand, local storage                                       |
| Server data | PostgreSQL, Drizzle ORM                                      |
| Email       | Resend                                                       |
| Secrets     | Infisical                                                    |
| Quality     | ESLint, Prettier, Husky, commitlint, GitHub Actions          |
| Deployment  | Vercel                                                       |

## Platform features

- Command palette (`Ctrl+K` / `Cmd+K`) across tools, tasks and the Library
- Homepage quick actions, file routing, favorites, and recent work
- Library of saved items, shared links and recent work, with stats
- Expiring, optionally password-protected share links
- URL shortening with click counts
- Webhook request capture and inspection
- Branded share emails, sent by DevTools or copied into your own mailbox
- Light/dark themes and responsive layouts

## Run locally

### Requirements

- Node.js 26, matching [`.nvmrc`](.nvmrc)
- pnpm 10
- The [Infisical CLI](https://infisical.com/docs/cli/overview), logged in to
  the project that holds the secrets (there is no `.env` file)
- PostgreSQL for shares, short links and the webhook inbox

```bash
git clone https://github.com/montasim/devtools.git
cd devtools
nvm use
pnpm install
infisical login
infisical init   # pick the DevTools project, if .infisical.yaml doesn't link it for you
pnpm db:migrate
pnpm dev
```

Open <http://localhost:3100>.

### Configuration

Secrets come from Infisical: `pnpm dev` and the `db:*` scripts run under
`infisical run`, which passes them in as environment variables. In production
the host provides the same variables. [`.env.example`](.env.example) lists them:

| Variable         | Purpose                                                     |
| ---------------- | ----------------------------------------------------------- |
| `DATABASE_URL`   | PostgreSQL connection (Drizzle)                             |
| `RESEND_API_KEY` | Resend key for share emails                                 |
| `FROM_EMAIL`     | Verified sender address                                     |
| `BASE_URL`       | Public site address; emails load their header image from it |

## Commands

| Command                                                   | Purpose                                                     |
| --------------------------------------------------------- | ----------------------------------------------------------- |
| `pnpm dev`                                                | Start the development server (secrets from Infisical)       |
| `pnpm build`                                              | Create a production build                                   |
| `pnpm start`                                              | Serve the production build                                  |
| `pnpm lint` / `pnpm lint:fix`                             | Run ESLint / apply safe fixes                               |
| `pnpm typecheck`                                          | Check TypeScript without emitting files                     |
| `pnpm check:api` / `pnpm check:mcp`                       | Check the REST and MCP tool contracts                       |
| `pnpm format` / `pnpm format:check`                       | Rewrite / check formatting with Prettier                    |
| `pnpm db:generate` / `pnpm db:migrate` / `pnpm db:studio` | Drizzle migrations and studio                               |
| `pnpm email:art`                                          | Redraw the animated email header (`public/email/share.gif`) |

`pnpm prepare` installs the repository's Husky hooks and normally runs as an
install lifecycle step.

The GitHub Actions workflow runs dependency installation, lint, TypeScript,
and the production build for pushes and pull requests targeting `main`.

## Architecture

```mermaid
flowchart LR
  Browser[Tool interface] --> Local[Local transforms and Library]
  Browser --> API[Server functions and API routes]
  API --> External[DNS / email / target services]
  API --> DB[(PostgreSQL / Drizzle)]
  DB --> Shares[Shares, short URLs, webhook inbox]
```

```text
src/routes/            Pages and API routes (TanStack Router file routes)
src/features/          Each area: tools, share, library, catalog, home…
src/features/json/tasks/registry.ts   Every tool and task
src/legacy/            Tool logic and data carried over from the first version
src/server/            Database, email templates, rate limiting, environment
src/components/        Layout and UI building blocks
drizzle/               Database migrations
prototype/             Static design prototype the pages were ported from
```

## Documentation

- [Page checklist for contributors](AGENTS.md)
- [Tool registry](src/features/json/tasks/registry.ts)
- [Environment variables](.env.example)
- [Database schema](src/server/db/schema.ts)
- [CI workflow](.github/workflows/ci.yml)

## Deployment

The maintained deployment runs at
[devtoolsn.vercel.app](https://devtoolsn.vercel.app). A deployment needs a
PostgreSQL database and the variables above. Use HTTPS, set `BASE_URL` to the
public origin, and run the Drizzle migrations before serving traffic.

## Limitations

- Browser security policies can block cross-origin API checks even when the
  target works from a server or CLI.
- DNS, IP reputation, disposable-email, and similar third-party information can
  be incomplete or stale.
- Cryptographic utilities are convenience tools, not a substitute for a
  reviewed key-management or password-storage design.
- Share and URL-shortener availability depends on the deployment and database;
  local-only utilities keep working without them.

## Contributing and security

Open a focused issue or pull request with reproduction steps, screenshots when
useful, and the checks you ran. New tools should declare whether input stays in
the browser, contacts a third party, or is persisted server-side.

Report vulnerabilities privately through the contact links on
[the maintainer's GitHub profile](https://github.com/montasim), not in a public
issue. Never include real secrets or user-submitted share content in reports.

The repository currently has no dedicated `CONTRIBUTING.md`, `SECURITY.md`,
`CODE_OF_CONDUCT.md`, or `SUPPORT.md`. Use
[Issues](https://github.com/montasim/devtools/issues) for public reports,
[Pull Requests](https://github.com/montasim/devtools/pulls) for changes, and the
maintainer's profile for private security reports. Contributions use
Conventional Commits as configured by commitlint.

Optional support through [SupportKori](https://www.supportkori.com/montasim)
helps fund hosting and maintenance.

## Funding

Optional SupportKori contributions help cover hosting, database services, and
maintenance of the growing tool catalog. Bug reports, tests, accessibility
improvements, and documentation are equally valuable.

[![Support DevTools on SupportKori](https://img.shields.io/badge/Support_DevTools-SupportKori-00B8B5?style=for-the-badge)](https://www.supportkori.com/montasim)

## License

Licensed under the [MIT License](LICENSE).

## Maintainer

[Mohammad Montasim Al Mamun Shuvo](https://github.com/montasim)
