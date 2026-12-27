# KrishiSetu (कृषि सेतु)

**Better Prices. Better Storage. Better Future.**

KrishiSetu is a mobile-first agricultural marketplace concept for Maharashtra and India. It helps farmers publish crops, compare buyer offers, respond to buyer requirements, and estimate whether immediate sale or storage may yield more. Buyers can publish crop requirements and negotiate offers directly with farmers. This MVP does not claim live prices, verified users, online payments, or completed sale settlement.

## Current features

- Responsive public homepage and crop discovery.
- Farmer, buyer, and storage-owner registration/login.
- Short-lived access tokens and rotating HttpOnly refresh cookies.
- Farmer dashboard with crop listing creation, editing, deletion-by-archive, detail view, and ownership checks.
- Crop image upload/removal with file size, MIME, and signature validation.
- Server-side crop/district/price/quantity filters, sorting, and pagination.
- Buyer requirements with crop/district search, expiry, and buyer-owned cancellation.
- Crop purchase offers on farmer listings and farmer responses to buyer requirements, including counteroffers, rejection, offer comparison, and partial acceptance.
- Transactional inventory updates to prevent concurrent offer acceptance from overselling crop stock.
- Storage-owner listings for shops, godowns, warehouses, and storage rooms, with private address handling and content-validated image uploads.
- Farmer storage discovery by district/taluka, monthly price, capacity, property type, and rental-date availability.
- Monthly rental requests, owner approval/rejection, booking history, and transactional prevention of overlapping approved bookings.
- A sell-now versus store-then-sell calculator that includes monthly storage rent, rental duration, other costs, and crop loss.
- Server-side role/ownership enforcement, request validation, pagination, and API health status.
- English, Hindi, and Marathi language selector foundation.

## Technology

React + Vite + Tailwind CSS, React Router, Redux Toolkit, Axios, React Hook Form, Zod, Lucide React, Recharts, Leaflet, i18next, Node.js, Express, MongoDB/Mongoose, bcrypt, and JWT.

## Requirements and setup

- Node.js 20.19+ or 22.12+ and npm.
- MongoDB local or Atlas connection string.

```powershell
Copy-Item .env.example .env
# Set unique JWT_ACCESS_SECRET and JWT_REFRESH_SECRET values in .env
npm install
npm run dev
```

The Vite client runs at `http://localhost:5173`; the API runs at `http://localhost:5000`. Health check: `http://localhost:5000/api/v1/health`. MongoDB must be running for registration and crop endpoints. `.env` is ignored by Git.

The Vite proxy keeps local API and image requests same-origin by default. Offer acceptance, buyer-requirement cancellation, and storage booking decisions use MongoDB transactions, so those workflows require MongoDB running as a replica set (MongoDB Atlas supports this). Development uploads are saved under `server/uploads`; production deployments need persistent object storage.

## Commands

- `npm run dev` — client and API together.
- `npm run build` — production client build.
- `npm run lint` — lint client and server.
- `npm run format` — format supported source and documentation files with Prettier.
- `npm run format:check` — verify formatting.
- `npm test` — backend unit/API tests and client calculator tests using an ephemeral replica-set MongoDB test server (the first run may download its MongoDB binary).
- `npm run start -w server` — production API start.

## Structure

```text
client/      React application
server/      Express API, Mongoose models, middleware, and tests
docs/        Development plan, architecture, database, API, security, deployment
```

## API and design documentation

See `docs/api-documentation.md`, `docs/architecture.md`, and `docs/database-design.md`. All endpoints use `/api/v1`; errors are returned in a consistent JSON envelope. More implementation details and MVP boundaries are tracked in `docs/development-plan.md`.

## Free deployment preparation

The repository includes a Vercel static-client configuration and Render API blueprint. Deployment uses GitHub as the source repository, Vercel for the React client, Render for the Express API, and MongoDB Atlas for replica-set transactions. See `docs/deployment.md` for required account setup and environment variables. No hosted deployment is live from this folder until the code is pushed to a GitHub repository and connected to those services.

## Remaining limitations

KrishiSetu does not process rent payments, deposits, refunds, crop sale settlements, or rental agreements. One approved booking reserves the whole property for its month-based date range; pending requests do not reserve dates, and approved bookings cannot yet be cancelled through the app. Property and user identity, storage suitability, security, and quality are not independently verified. There are no live market prices, maps, messaging, notifications, reviews, moderation, or seed/demo accounts. The calculator uses only user-entered assumptions and is not a price forecast or promise. Local image uploads are not durable on free cloud instances; configure object storage before production use.

See [`docs/limitations.md`](docs/limitations.md) for the full MVP boundary and deployment gaps.
