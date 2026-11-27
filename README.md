# Tournament Director

A web app that runs Bowling Megabucks tournaments.

The app has two parts:

- **`web/`**: the React front end (Vite and TypeScript). Deploys to GreenGeeks as static files.
- **`api/`**: the Node.js API (Express and TypeScript). Deploys to Azure App Service.

The API reads and writes the legacy MariaDB database through Prisma. The web app calls the API and never touches the database.

## Mutation testing

| Project | Score                                                                                                                                                                                                                                                                                                                     |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| web     | [![Mutation testing badge (web)](https://img.shields.io/endpoint?style=plastic&url=https%3A%2F%2Fbadge-api.stryker-mutator.io%2Fgithub.com%2Fbowlingmegabucks%2Ftournament-director%2Fmain%3Fmodule%3Dweb)](https://dashboard.stryker-mutator.io/reports/github.com/bowlingmegabucks/tournament-director/main?module=web) |
| api     | [![Mutation testing badge (api)](https://img.shields.io/endpoint?style=plastic&url=https%3A%2F%2Fbadge-api.stryker-mutator.io%2Fgithub.com%2Fbowlingmegabucks%2Ftournament-director%2Fmain%3Fmodule%3Dapi)](https://dashboard.stryker-mutator.io/reports/github.com/bowlingmegabucks/tournament-director/main?module=api) |

## Business rules

The rules are the source of truth. Read these before you change a feature.

- **[docs/requirements/](docs/requirements/README.md)**: what the new app does, feature by feature. Each rule has an ID (for example `TRN-01`), and the tests cite it.
- **[docs/migration/](docs/migration/README.md)**: the legacy rules, with the same IDs. Use it to check what the old app did and why we changed it. Open questions and decisions live in [decisions-and-questions.md](docs/migration/decisions-and-questions.md).
- **[docs/v1-requirements.md](docs/v1-requirements.md)**: the checklist for version 1.0.0.

## Tech stack

| Area           | Choice                                                                  |
| -------------- | ----------------------------------------------------------------------- |
| Front end      | Vite, React, TypeScript, TanStack Query, CSS Modules                    |
| API            | Express 5, TypeScript, Zod, helmet, cors, pino                          |
| Database       | MariaDB 11.4 (legacy schema), Prisma 7. Schema changes are SQL scripts. |
| Sign-in        | Better Auth (email and password, sessions in the database)              |
| Live updates   | Server-sent events                                                      |
| Telemetry      | OpenTelemetry: Seq locally, Application Insights in production          |
| Tests          | Vitest, Testing Library, MSW, Supertest, Testcontainers, Playwright     |
| Mutation       | Stryker (web and api)                                                   |
| Lint and style | ESLint, Prettier, axe (WCAG 2.2 AA checks in end-to-end tests)          |
| CI and deploy  | GitHub Actions, SonarCloud, FTP (web), Azure App Service (api)          |

## Getting started

You need:

- Node 24 (`web/.nvmrc` and `api/package.json` set the version)
- Docker, for the local services
- `python3` and Docker, only if you run the whole-tournament test

Then:

```sh
npm run setup           # install packages in the root, api/, and web/
npm run services:up     # start Seq, MariaDB, and Mailpit
npm --prefix api run db:tables   # create the tables in the local database
npm run db:seed         # add sample data and one sign-in user per role
npm run dev             # API on port 3000, web on port 5173
```

Open <http://localhost:5173>. The Seq log viewer is at <http://localhost:15380>, and the Mailpit inbox is at <http://localhost:15325>.

For the sign-in users and passwords, and for the first production admin, see [docs/api-standards.md](docs/api-standards.md#database).

To run the web app with no API, use `npm run dev:mocks`.

## Commands

Run these from the repo root.

| Command                      | What it does                                                      |
| ---------------------------- | ----------------------------------------------------------------- |
| `npm run setup`              | Install packages in the root, `api/`, and `web/`                  |
| `npm run dev`                | Run the API and the web app together                              |
| `npm run dev:mocks`          | Run the web app with mock data (no API)                           |
| `npm run services:up`        | Start the Docker Compose services                                 |
| `npm run services:down`      | Stop them                                                         |
| `npm run db:seed`            | Add sample data to the local database                             |
| `npm run users:create-admin` | Create an admin user                                              |
| `npm run check`              | Run every test, lint, format, and type check                      |
| `npm run check:version`      | Compare the version with `main` and the newest tag                |
| `npm run check:dist`         | Fail if `web/dist` holds the quick-login text or seeded passwords |

Each folder also has its own commands. See [web/](web/) and [api/](api/) for `npm test`, `npm run lint`, `npm run typecheck`, and `npm run test:mutation`.

To play a whole tournament in a browser, run `npm run test:lifecycle` in `web/`. It takes about 5 minutes. See [docs/plans/lifecycle-e2e.md](docs/plans/lifecycle-e2e.md).

## Before you open a pull request

1. Run `npm run check` from the root.
2. Run the end-to-end tests (`npm run test:e2e` in `web/`) if you changed a screen or a flow.
3. Add or change tests with the code. Cite the rule ID in each test.
4. Keep the version the same in `api/package.json` and `web/package.json`. Run `npm run check:version`.

CI runs these checks again, plus the mutation tests.

## Project layout

```text
api/            Express API (features/<name>/ holds routes, repository, types, tests)
web/            React app (features/<name>/ holds components, hooks, API calls, tests)
docs/           business rules, standards, plans, deployment, and status
scripts/        repo scripts (version check, dist check)
docker-compose.yml   local Seq, MariaDB, and Mailpit
```

## Documentation

| Document                                                 | Read it for                                    |
| -------------------------------------------------------- | ---------------------------------------------- |
| [docs/requirements/](docs/requirements/README.md)        | The rules for each feature in the new app      |
| [docs/migration/](docs/migration/README.md)              | The legacy rules and open questions            |
| [docs/v1-requirements.md](docs/v1-requirements.md)       | What is left for 1.0.0                         |
| [docs/status-history.md](docs/status-history.md)         | What is built, branch by branch                |
| [docs/api-standards.md](docs/api-standards.md)           | API structure, logging, access, database rules |
| [docs/frontend-standards.md](docs/frontend-standards.md) | Front-end structure and rules                  |
| [docs/testing.md](docs/testing.md)                       | How to test each layer                         |
| [docs/deployment.md](docs/deployment.md)                 | How the app reaches production                 |
| [docs/dotnet-to-node.md](docs/dotnet-to-node.md)         | Node and React terms, with .NET comparisons    |
| [CLAUDE.md](CLAUDE.md)                                   | Project notes for AI coding assistants         |

## Versions and releases

The whole repo has one version, for example `0.4.0`. Release candidates use `1.0.0-rc.N`. Each release gets a tag named `v<version>`.

## Deployment

- **API:** pushes to `main` deploy the API to Azure App Service first.
- **Web:** after the API deploys, the web app deploys to GreenGeeks over FTP.

Before you deploy a change that adds a table or a column, run its SQL script once per database. The list is in [CLAUDE.md](CLAUDE.md#status-and-plan) and in [docs/deployment.md](docs/deployment.md).
