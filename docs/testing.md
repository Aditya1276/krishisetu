# Testing

Run these checks from the workspace root:

```powershell
npm test
npm run lint
npm run build
```

`npm test` starts an isolated, temporary single-node MongoDB replica set for API integration tests; the first run may download a MongoDB test binary. Backend tests cover role-safe registration, login and refresh-token rotation/revocation, protected routes, crop create/read/update/archive/search and image handling, buyer requirements and offers, partial acceptance, concurrent crop offer acceptance without overselling, storage property permissions/search, monthly rental requests, approval/rejection, address privacy, approved-booking availability, overlap rejection and concurrent booking approvals. Client tests cover net-earnings estimates, monthly storage rent calculations, and invalid inputs. The temporary database and upload directory are separate from development data.

For a manual end-to-end check, configure `.env` from `.env.example`, use distinct random JWT secrets, and start MongoDB. Run `npm run dev`, then:

1. Open `http://localhost:5173/register?role=farmer`, create a farmer account, and sign in.
2. Open the farmer dashboard, create a crop listing, and optionally upload a JPEG, PNG, or WebP image (up to five files, 5 MB each).
3. Browse `/crops`; filter by crop, district, price, minimum quantity, and sort order, then open a listing.
4. Return to the dashboard to edit the listing and archive it. Archived listings no longer appear in public search.
5. Sign out and verify `/farmer` redirects to login. A buyer account should not be able to edit crop listings; the integration suite checks that authorization boundary.

To manually smoke-test the buyer marketplace, use a buyer and a farmer account:

1. Sign in as a buyer and open `/buyer`. Publish a requirement with a future expiry, valid per-farmer limits, and a district.
2. Sign out, create or use a farmer account with an active listing for the required crop, and open `/requirements`. Submit an offer against the buyer requirement.
3. Sign in as the buyer again, open `/buyer`, and compare the incoming offer. Counter, reject, or accept it. A partial acceptance must be smaller than or equal to the current terms and satisfy the linked requirement limits.
4. To test a direct offer, open an active crop listing while signed in as the buyer and submit an offer. Continue negotiation from the buyer or farmer dashboard.
5. Open `/calculator`, enter the crop quantity, sell-now and later prices, and applicable costs/loss estimate. The comparison is based only on those inputs and is not a live quote.

To manually smoke-test storage rental, use one storage-owner and one or more farmer accounts:

1. Register as a storage owner and open `/storage/owner`. List a shop, godown, warehouse, or storage room with capacity, monthly rent, location, and optional photos.
2. As a farmer, open `/storage`, search by district/taluka, property type, price, minimum capacity, and a future start month/duration. Exact address and pincode stay hidden before approval.
3. Submit a monthly rental request with a required capacity that fits the property. Verify it appears as pending in the owner workspace.
4. Approve or reject it as the owner. Approved bookings reveal the exact address to booking participants and remove the property from searches for overlapping months.
5. Submit another request for the same period and attempt approval; the overlap must be rejected. A non-overlapping period can be approved.
6. On `/calculator`, enter the monthly rent and duration alongside crop prices, transport/handling costs, and expected storage loss to compare estimates.

Registration, listings, and image uploads require a reachable MongoDB instance in development. Offer acceptance, requirement closure, and storage booking create/approval/archive require MongoDB transaction support; use a replica set or MongoDB Atlas.
