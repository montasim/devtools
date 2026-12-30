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

634 tools in 12 groups: Images, PDF, Data, Developer, Text, Design, Files, Utilities, Business, Social, Security and Media. Some of them run AI models on your own device.

The list lives in [`src/data/catalog.json`](src/data/catalog.json), and each tool's work in [`src/tools`](src/tools).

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

Get a key from [API keys](https://devtoolsn.vercel.app/settings/keys). Supported REST
operations use `POST /api/v1/tools/<tool>/<task>` with the key as a bearer token.
Each tool with an API shows its endpoint, settings and an example on its own page.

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
| Interface   | Tailwind CSS 4, Radix UI, Hugeicons                          |
| Client data | Zustand, local storage                                       |
| Server data | PostgreSQL, Drizzle ORM                                      |
| Email       | Resend                                                       |
| Quality     | ESLint, Prettier, Playwright, GitHub Actions                 |
| Deployment  | Vercel (Nitro)                                               |

## Platform features

- Command palette (`Ctrl+K` / `Cmd+K`) across tools, tasks and the Library
- Homepage quick actions, file routing, favorites, and recent work
- Library of saved items, shared links and recent work, with stats
- Expiring, optionally password-protected share links
- URL shortening with click counts
- Webhook request capture and inspection
- Light/dark themes and responsive layouts

## Run locally

You need Node.js 26 (see [`.nvmrc`](.nvmrc)) and pnpm 10. Nothing else: development uses a throwaway database on your machine and writes email to a file in the temp folder.

```bash
git clone https://github.com/montasim/devtools.git
cd devtools
pnpm install
pnpm dev
```

Open <http://localhost:3300>.

## Commands

| Command           | Purpose                                                    |
| ----------------- | ---------------------------------------------------------- |
| `pnpm dev`        | Start the development server                               |
| `pnpm build`      | Create a production build                                  |
| `pnpm check`      | Types, lint, project rules, API and MCP checks, formatting |
| `pnpm db:migrate` | Apply `drizzle/*.sql` to the database in `DATABASE_URL`    |
| `pnpm test:text`  | Run the browser tests                                      |

GitHub Actions runs `pnpm check` and the build for pushes and pull requests targeting `main`.

## Architecture

```text
src/routes/       Pages and API routes (TanStack Router file routes)
src/components/   Page types, app pages, shell and UI parts
src/tools/        What each tool does, shared by the page, the API and MCP
src/server/       Database, email, keys, limits
src/data/         Tool list, settings, descriptions
drizzle/          Database changes
reference/        The design the app follows
```

## Documentation

- [Rules for every change](AGENTS.md)
- [Tool addresses](docs/tool-addresses.md)
- [Database schema](src/server/db/schema.ts)
- [CI workflow](.github/workflows/ci.yml)

## Deployment

The maintained deployment runs at [devtoolsn.vercel.app](https://devtoolsn.vercel.app). A deployment needs:

| Variable                | Purpose                                                                                 |
| ----------------------- | --------------------------------------------------------------------------------------- |
| `DATABASE_URL`          | PostgreSQL connection                                                                   |
| `BASE_URL`              | Public site address, used in API key emails                                             |
| `RESEND_API_KEY`        | Resend key for sending API keys                                                         |
| `FROM_EMAIL`            | Verified sender address                                                                 |
| `OPENROUTER_API_KEY`    | Optional: lets search and the AI workspace understand requests with free online models  |
| `OPENROUTER_PER_DAY`    | Optional: the most requests sent to them a day, 900 unless set                          |
| `VITE_GOOGLE_CLIENT_ID` | Optional: turns on Google Drive in Save, Share and Settings; read when the app is built |

Run `pnpm db:migrate` before serving traffic.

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
Conventional Commits.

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
