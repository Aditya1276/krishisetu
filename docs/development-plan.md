# KrishiSetu Development Plan

## Product and MVP scope

KrishiSetu connects Indian farmers with multiple crop buyers and nearby storage owners. The current MVP includes role-based accounts, farmer crop listings, buyer requirements, offer negotiation with inventory-safe acceptance, a storage rental marketplace, and a user-input sell-now versus store comparison. The release deliberately excludes real payments, live market-price claims, paid messaging, and unverified user badges.

## Architecture

- **Client:** React 19 + Vite, JavaScript, Tailwind CSS, React Router, Redux Toolkit, Axios, React Hook Form, Zod, Lucide, Recharts, Leaflet, and i18next. ESLint and Prettier are configured at the workspace root.
- **Server:** Node.js + Express REST API under `/api/v1`, Mongoose/MongoDB, Zod validation, bcrypt password hashing, short-lived JWT access tokens, and rotating refresh tokens stored as hashes and delivered in HttpOnly cookies.
- **Persistence:** MongoDB documents for users, refresh sessions, crop listings, buyer requirements, crop offers, storage properties, and storage bookings. API ownership checks keep private account data scoped to its owner. Development image uploads are size/type/signature checked and written under `server/uploads`.
- **Inventory safety:** Accepting an offer updates offer status, listing quantity, and linked requirement quantities in one MongoDB transaction. A replica set is required for these transaction-backed actions.
- **Storage availability:** A rental request records UTC month-boundary dates and a snapshot of monthly rent. Approval serializes on the property document and rejects any overlap with another approved booking. The whole property is reserved for the approved period.
- **Initial data boundary:** No fabricated live prices or verification claims. The homepage uses example numbers only when explicitly labelled as illustrative; public listings and market data are database-backed.

## MVP boundaries and assumptions

- Public registration supports farmer, buyer, and storage-owner roles. Admin accounts are provisioned outside public registration.
- Farmer profile address fields are optional at registration and can be completed later.
- Crop and requirement quantities are normalized to kilograms and prices to integer paise per quintal by the API.
- MongoDB is required for account, crop, and health-readiness checks; the HTTP server can still start and report database unavailability.
- Sale settlement, rental payments/deposits/refunds, rental cancellation, official market-data integration, maps, chat/notifications, production object storage, and production deployment remain future increments.

## Progress checklist

- [x] Phase 0: inspect workspace; define scope, architecture, data boundaries, and API approach.
- [x] Phase 1: initialize Vite/React and Express workspaces; configure Tailwind, environment examples, MongoDB, public layout, homepage, and health route.
- [x] Initial follow-on: implement role-safe account registration/login/refresh and farmer crop-listing CRUD.
- [x] Phase 2 core: role-limited registration/login, refresh rotation, protected API routes, and database-backed authentication tests.
- [ ] Phase 2 remaining: profile editing and saving language changes to the user profile.
- [x] Phase 3 core: crop CRUD/archive, protected image upload/removal, price/quantity/district filters, sorting, pagination, and detail view.
- [ ] Phase 3 remaining: production object-storage provider and broader UX/accessibility review.
- [x] Buyer marketplace: publish/search/cancel buyer requirements; create listing and requirement-linked offers; counter, reject, compare, and partially accept offers.
- [x] Inventory-safe acceptance: transactional stock and requirement decrement with concurrent-acceptance coverage.
- [x] Net earnings calculator: compare sell-now and store-then-sell estimates with crop loss, storage, transport, and other costs.
- [x] Storage rental: owner property listings and photos; farmer location/price/capacity/date search and monthly rental requests; owner approval/rejection and overlap-safe availability.
- [x] Storage calculator: monthly storage rent and duration included in the sell-now versus store estimate.
- [x] Free deployment preparation: Vercel client rewrites and Render API blueprint for a GitHub-connected deployment.
- [ ] Later phases: trust and verification, communication/notifications, maps, official market prices, admin, payments/settlement, durable object storage, and live deployment.

## API outline

All endpoints are versioned under `/api/v1`. Success responses use `{ success, message, data, meta }`; failures use `{ success, message, errors }`.

- `GET /health` reports service and MongoDB status.
- `/auth`: register, login, refresh, logout, and current-user routes.
- `/crops`: public paginated/searchable active listings; authenticated farmer create/edit/archive; owner-only detail/edit/delete and image management.
- `/requirements`: public search; buyer-only create, own-list view, and close; farmer-only response offers.
- `/offers`: buyer-only direct offers; buyer/farmer own-offer listing, counters, acceptance, and rejection.
- `/storage/properties`: public search/detail; storage-owner create, own-list, edit, archive, and image management.
- `/storage/properties/:id/bookings`: farmer monthly rental request; `/storage/bookings/:id/approve|reject` is owner-only and date-overlap checked.

## Delivery order

1. Start MongoDB and configure environment; run server and Vite client together.
2. Verify health status, register a farmer, then create and browse a crop listing.
3. Create a buyer requirement, submit a farmer response or send a direct crop offer, then negotiate and accept a quantity.
4. Use the calculator with current local quotes and actual storage/transport costs; do not treat its result as live market advice.
5. Complete production deployment, object-storage setup, and remaining trust/notification/payment workflows before a public launch.
