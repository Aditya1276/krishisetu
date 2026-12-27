# API Documentation

Base URL: `http://localhost:5000/api/v1`

## Health

- `GET /health` — service status, MongoDB connection state, and uptime. Returns HTTP 200 when ready or 503 when MongoDB is disconnected.

## Authentication

- `POST /auth/register` — `{ name, email, password, role, preferredLanguage? }`; creates farmer, buyer, or storage-owner account.
- `POST /auth/login` — `{ email, password }`; returns user + short-lived access token and sets a refresh cookie.
- `POST /auth/refresh` — requires the refresh cookie and `X-Refresh-Request: 1`; rotates the cookie and access token.
- `POST /auth/logout` — revokes the current refresh session and clears the cookie.
- `GET /auth/me` — bearer access token required.

## Crops

- `GET /crops?crop=&district=&minPricePerQuintal=&maxPricePerQuintal=&minQuantityKg=&page=&limit=&sort=` — public active listings with server-side filters, sorting, and pagination. Price bounds use INR/quintal; quantity uses normalized kg.
- `GET /crops/:id` — public active listing detail.
- `POST /crops` — farmer role required; accepts crop, variety, description, quantity, unit, price, harvest date, grade, moisture, and location.
- `GET /crops/my-listings` — farmer role required.
- `GET /crops/my-listings/:id` — owning farmer only.
- `PATCH /crops/:id` — owning farmer only; editable listing fields.
- `DELETE /crops/:id` — owning farmer only; archives the listing.
- `POST /crops/:id/images` — owning farmer only; multipart field `images`, up to 5 JPEG/PNG/WebP images, 5 MB each.
- `DELETE /crops/:id/images/:filename` — owning farmer only.

## Buyer requirements

- `GET /requirements?crop=&district=&page=&limit=` — public search for open, unexpired requirements with remaining quantity available.
- `GET /requirements/mine` — buyer role; lists the signed-in buyer's requirements.
- `POST /requirements` — buyer role; accepts `{ crop, quantity, unit, minQuantityPerFarmer, maxQuantityPerFarmer, pricePerQuintalRupees, qualityGrade?, maxMoisturePercent?, pickupDelivery, paymentTerms?, location: { district, state? }, expiresAt }`.
- `POST /requirements/:id/offers` — farmer role; submits an offer linked to the requirement with `{ cropListingId, quantityKg, pricePerQuintalRupees, message? }`. The listing must be the farmer's active matching crop.
- `POST /requirements/:id/close` — owning buyer; closes the requirement and expires its open offers.

## Offers

- `GET /offers` — buyer or farmer role; returns the signed-in user's offers (up to 100), with public buyer/farmer names and limited crop/requirement details.
- `POST /offers` — buyer role; sends a direct offer against an active crop listing using `{ cropListingId, quantityKg, pricePerQuintalRupees, message? }`.
- `POST /offers/:id/counter` — offer participants; submits `{ quantityKg, pricePerQuintalRupees, message? }` when it is the caller's turn. Negotiations are limited to 20 terms.
- `POST /offers/:id/accept` — offer participants; accepts the current terms, optionally with `{ acceptedQuantityKg }` for a smaller quantity. Acceptance updates inventory and any linked requirement within a MongoDB transaction.
- `POST /offers/:id/reject` — offer participants; rejects the offer.

## Storage properties and monthly bookings

- `GET /storage/properties?district=&taluka=&propertyType=&minCapacityKg=&minMonthlyRentRupees=&maxMonthlyRentRupees=&startMonth=YYYY-MM&months=&page=&limit=` — public search. `startMonth` and `months` must be provided together; when present, results omit properties with approved overlapping bookings. Public results do not include exact street address or pincode.
- `GET /storage/properties/:id` — public active property detail; sensitive address fields remain hidden.
- `GET /storage/properties/mine` — storage-owner role; all properties belonging to the signed-in owner.
- `POST /storage/properties` — storage-owner role; accepts `{ name, propertyType, description?, areaSqFt?, capacityKg, monthlyRentRupees, location: { village?, taluka?, district, state?, pincode?, address? } }`. Property types are `shop`, `godown`, `warehouse`, and `storage_room`.
- `PATCH /storage/properties/:id` — owning storage owner; full validated listing replacement.
- `DELETE /storage/properties/:id` — owning storage owner; archives a property when it has no current/future approved bookings and cancels pending requests.
- `POST /storage/properties/:id/images` and `DELETE /storage/properties/:id/images/:filename` — owning storage owner; JPEG/PNG/WebP uploads, max 5 MB each and five images per property.
- `POST /storage/properties/:id/bookings` — farmer role; `{ startMonth: "YYYY-MM", months, requiredCapacityKg, message? }`. The monthly rent is snapshotted when requested. A request remains pending until owner approval and does not reserve the dates.
- `GET /storage/bookings` — farmer or storage-owner role; lists the signed-in user's rental requests or property requests. Exact property address and pincode are included only for approved bookings.
- `POST /storage/bookings/:id/approve` and `POST /storage/bookings/:id/reject` — storage-owner role; request owner only. Approval checks current property capacity and rejects any overlapping approved booking in a transaction.

## Units, errors, and transaction support

Offer and requirement quantities use kg after API normalization; stored prices are integer paise per quintal. Requirement quantity units can be kg, quintal, or tonne. Offer acceptance is inventory-safe under concurrent requests. Storage booking decisions serialize on their property and disallow any overlap with an approved booking. Both require MongoDB transaction support (a replica set, including MongoDB Atlas). Accepted offers record the accepted quantity and price and update inventory; this MVP does not execute crop sale settlement or rental payments.

Images are stored locally under `server/uploads` for development and served at `/uploads/...`; deployments need persistent/object storage. Request errors return HTTP status codes with `{ success: false, message, errors }`.
