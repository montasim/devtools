# DevTools

**A fast toolbox for formatting, generating, testing, and inspecting developer data.**

[![CI](https://github.com/montasim/devtools/actions/workflows/ci.yml/badge.svg)](https://github.com/montasim/devtools/actions/workflows/ci.yml)
[![Live app](https://img.shields.io/badge/live-devtoolsn.vercel.app-000000?logo=vercel)](https://devtoolsn.vercel.app)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow.svg)](LICENSE)
[![Support on SupportKori](https://img.shields.io/badge/support-SupportKori-ffdd00)](https://www.supportkori.com/montasim)

DevTools puts more than 50 everyday utilities behind one searchable interface:
JSON and text transforms, encoders, generators, network diagnostics, security
inspectors, and reference tables. Most transformations run locally in the
browser, while account sync, saved shares, short links, webhooks, and selected
network checks use server-side APIs.

**[Open DevTools](https://devtoolsn.vercel.app)** · Press `Ctrl+K` or `Cmd+K`
inside the app to jump directly to a tool.

> **Project status:** the public tool suite is actively deployed. Local-only
> transforms need nothing but the browser; sharing, short links, the webhook
> inbox and server-assisted network tools depend on the server APIs and
> PostgreSQL. CI validates lint, TypeScript, and a production build for changes
> targeting `main`.

## Why DevTools?

Small developer tasks often mean searching for many unrelated websites,
rechecking how each handles pasted data, and losing context between tools.
DevTools keeps those workflows in one consistent, searchable interface and
makes the local-versus-network processing boundary explicit.

## Tool collection

| Area              | Included workflows                                                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Structured data   | JSON, XML, SVG, HTML, CSS, SQL, YAML, and CSV formatting or transformation                                                                           |
| Text and encoding | Text cleanup and diff, Base64, URL encoding, HTML entities, cURL conversion, fancy/leet text, and text art                                           |
| Generators        | UUID/ULID/NanoID, hashes, bcrypt/Argon2, RSA keys, passwords, passphrases, QR codes, sample data, and Git branch names                               |
| Network and APIs  | Request builder, header parser, WebSocket tester, CORS checker, DNS lookup, STUN/TURN checks, webhook inbox, certificate decoding, and IP/CIDR tools |
| References        | Regex, HTTP status, MIME and Content-Type, Unicode, ASCII, emoji, time zones, and cron expressions                                                   |
| Browser utilities | Markdown preview, color and unit conversion, web playground, email-domain checks, spam-word checks, and RSS analysis                                 |

The task registry in [`src/features/json/tasks/registry.ts`](src/features/json/tasks/registry.ts)
is the source of truth for the tools and their tasks; the catalogue in
[`src/features/catalog/tools.ts`](src/features/catalog/tools.ts) feeds the
Tools menu, the All tools page and search.

## Using DevTools

### Run a local transformation

1. Open [DevTools](https://devtoolsn.vercel.app) and press `Ctrl+K` or `Cmd+K`.
2. Search for a formatter, encoder, generator, parser, or reference page.
3. Paste or generate the input and choose the relevant tab or operation.
4. Review the result before copying or downloading it.
5. Clear the browser state when working on a shared device.

### Run a network check

1. Open the API, WebSocket, DNS, CORS, STUN/TURN, webhook, or email-domain tool.
2. Confirm that you are authorized to contact the target and that the request
   contains no secret that should be kept out of a third-party service.
3. Submit the narrowest useful request and inspect status, headers, timing, and
   response output.
4. Treat browser CORS failures and third-party lookup results as diagnostic
   evidence, not definitive proof that a service is unavailable or safe.

### Save or share work

Save keeps a result in your Library, in this browser only. Share creates a
read-only link (optionally expiring and password-protected), stored on the
server; links can be revoked from the Library at any time.

## Privacy boundary

“Browser-based” does not mean every feature is offline. The boundary is:

- Formatters, encoders, generators, parsers, and most reference tools process
  their current input in the browser.
- API, WebSocket, DNS, CORS, IP, STUN/TURN, email-domain, leaked-password, RSS,
  and webhook utilities necessarily contact the selected target or a server
  endpoint.
- Creating a share link or a shortened URL stores the submitted state in
  PostgreSQL. Password-protected shares store a password hash, but their
  content is still held server-side.
- The Library (saved items and recent work) and preferences stay in local
  storage in that browser.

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
