# Farmora Frontend

React single-page app of Farmora, a B2B platform that connects agricultural **supply** (supply lots from verified suppliers) with **demand** (businesses that buy produce). Buyers and suppliers trade through buyer-led procurement, supplier-led auction or order matching; every confirmed result becomes a transaction followed through term sheet, contract, transportation, acceptance, settlement and payment tracking. The business flows B0–B8 are specified in the BRDs (`docs/analysis` of the Farmora documentation).

Stack: React 19, Vite 8, TypeScript, React Router 7, keycloak-js.

The other parts of Farmora are separate repositories:

| Repository | What | Used by this app for |
| --- | --- | --- |
| `farmora-backend` | Spring Boot API + Keycloak + PostgreSQL | Login (OIDC + PKCE against Keycloak) and every `api/**` call (`REST + Bearer JWT`) |
| `farmora-ai` | Assistant service | Nothing directly: the chat goes through the API (`api/assistant/*`) |

## Status: what is real and what is demo

| Part | State |
| --- | --- |
| Sign-up, login, password reset, role-based routing | **Real**: Keycloak (realm `agri-platform`) |
| Admin area: page text, announcements, operating rules, product catalog, users | **Real**: through the API |
| Supplier, buyer and coordinator areas: verification, plans, lots, demands, auctions, order matching, transactions B4–B8, cases | **UI on demo data in the browser**, kept in localStorage and shared between tabs of one browser. Not yet in the database. |
| Assistant chat | **Real** when the API and the AI service are running |

## Roles

| Role | How you get it | Lands on | Does |
| --- | --- | --- | --- |
| Supplier | Sign-up (account type) | `/supplier` | Gets verified with production areas, plans production, creates supply lots, sells through proposals, auctions or sell orders, completes term sheets, confirms payments received |
| Buyer | Sign-up (account type) | `/buyer` | Gets verified, buys through demands, auction bids or buy orders, confirms contracts, records acceptance and payments |
| Coordinator | Granted by an admin in Keycloak | `/coordinator` | Verifies suppliers, production areas and buyers; monitors sessions and transactions; keeps the logistics directory; handles cases |
| Admin | Granted by an admin in Keycloak | `/admin` | Changes site text, announcements, rules and products; sees all users |

Demo accounts (from the realm import in `farmora-backend`): `farmora.supplier` / `Supplier@123`, `farmora.buyer` / `Buyer@123`, `farmora.coordinator` / `Coordinator@123`.

## Run it locally

You need Node 20.19+ or 22.12+. Start `farmora-backend` first (Keycloak on 8081, API on 8082); see its README.

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

Open http://localhost:5173. Vite uses strict port `5173`: it is the origin Keycloak's `farmora-web` client and the API's CORS allow. If the port is taken, stop the other process rather than changing the port (otherwise update `FRONTEND_URL` and `APP_CORS_ALLOWED_ORIGIN` in `farmora-backend` too).

For a quick look at the screens without the backend: `VITE_AUTH_BYPASS=true` in `.env.local` opens every area without signing in (dev server only, never in a build). Admin pages and the chat still need the API.

Checks: `npm run lint` and `npm run build`.

## Configuration

| Variable | Points to | Local default |
| --- | --- | --- |
| `VITE_API_URL` | Spring Boot API (`farmora-backend`), as the browser reaches it | `http://localhost:8082` |
| `VITE_KEYCLOAK_URL` | Keycloak (`farmora-backend`), as the browser reaches it | `http://localhost:8081` |
| `VITE_KEYCLOAK_REALM` | Keycloak realm | `agri-platform` |
| `VITE_KEYCLOAK_CLIENT_ID` | Public OIDC client | `farmora-web` |

These values are **compiled into the bundle** by `npm run build`. Build once per environment with that environment's values.

The backend must accept this app's origin: `FRONTEND_URL` (Keycloak redirect URIs and web origins) and `APP_CORS_ALLOWED_ORIGIN` (API) in `farmora-backend`.

## Deployment

The output of `npm run build` is a static site in `dist/`. Any static host works if it sends unknown paths to `index.html` (client-side routes such as `/supplier` or `/auth/callback`) and serves `silent-check-sso.html` as a file.

**Docker (nginx).** `Dockerfile` builds the bundle and serves it with nginx (`nginx.conf`: SPA fallback, long cache for `/assets/`, no cache for `index.html`):

```powershell
docker build -t farmora-frontend `
  --build-arg VITE_API_URL=https://api.example.com `
  --build-arg VITE_KEYCLOAK_URL=https://auth.example.com .
docker run -p 8080:80 farmora-frontend
```

To try the production build locally: `docker compose up --build`, then open http://localhost:5173 (stop `npm run dev` first; build arguments come from `.env`).

**Static hosts.** Add the host's SPA rewrite instead of `nginx.conf`, for example:
- Netlify: `public/_redirects` with `/*  /index.html  200`
- Vercel: `vercel.json` with `{"rewrites": [{"source": "/(.*)", "destination": "/index.html"}]}`

Set the `VITE_*` variables in the host's build settings.

## Repository map

| Path | Contents |
| --- | --- |
| `src/components/screens/<Area>/` | One folder per area (Supplier, Buyer, Coordinator, Admin, LandingPage, Auth): pages, `sections/`, `data/` or `model/` (demo data and logic), `styles/` |
| `src/lib/` | `keycloak.ts` (login, roles), `api.ts` (API calls), `verificationStore.ts` / `fulfilmentStore.ts` (shared demo state), `persist.ts` (localStorage), `site.ts` / `siteContent.ts` (admin configuration with defaults), `spreadsheet.ts` (Excel/CSV import) |
| `src/components/notifications/` | Notification bell and announcement banner, shared by all areas |
| `src/components/chatbot/` | Assistant chat; calls `api/assistant/*` on the API and runs the page actions it returns |
| `src/assets/` | Images. `logo.png` and `auth-pic.jpg` are also copied into the Keycloak theme in `farmora-backend` (`keycloak/themes/farmora/login/resources/img/`): update both when they change |
| `public/` | `favicon`, `silent-check-sso.html` (required by keycloak-js) |
| `Dockerfile`, `nginx.conf`, `compose.yml` | Production image |

## Documentation

| Doc | Read it for |
| --- | --- |
| [System flow and demo script](docs/system/README.md) | **Start here**: how the roles fit together and the order of the demo |
| [Supplier](docs/supplier/README.md) · [Buyer](docs/buyer/README.md) · [Coordinator](docs/coordinator/README.md) | Each role's screens and flow |
| `farmora-backend`: `docs/setup`, `docs/auth`, `docs/admin` | Running the backend, Keycloak and tokens, the admin area and the database |
| `farmora-ai`: `docs/policy` | The user-facing rules the assistant answers from |
