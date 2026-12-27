# Database Design

```mermaid
erDiagram
  USER ||--o{ REFRESH_SESSION : has
  USER ||--o{ CROP_LISTING : owns
  USER ||--o{ BUYER_REQUIREMENT : publishes
  USER ||--o{ CROP_OFFER : sends_or_receives
  USER ||--o{ STORAGE_PROPERTY : owns
  USER ||--o{ STORAGE_BOOKING : requests_or_approves
  CROP_LISTING ||--o{ CROP_OFFER : receives
  BUYER_REQUIREMENT o|--o{ CROP_OFFER : may_link
  STORAGE_PROPERTY ||--o{ STORAGE_BOOKING : reserved_by
  USER {
    ObjectId id
    string name
    string email
    string role
    string preferredLanguage
    string status
  }
  REFRESH_SESSION {
    ObjectId id
    ObjectId userId
    string tokenHash
    date expiresAt
    date revokedAt
  }
  CROP_LISTING {
    ObjectId id
    ObjectId farmerId
    string crop
    number quantityKg
    number pricePerQuintalPaise
    string unit
    string status
    date harvestDate
  }
  BUYER_REQUIREMENT {
    ObjectId id
    ObjectId buyerId
    string crop
    number totalQuantityKg
    number remainingQuantityKg
    number fulfilledQuantityKg
    number pricePerQuintalPaise
    string status
    date expiresAt
  }
  CROP_OFFER {
    ObjectId id
    ObjectId cropListingId
    ObjectId requirementId
    ObjectId buyerId
    ObjectId farmerId
    string termsHistory
    string status
    number acceptedQuantityKg
    number acceptedPricePerQuintalPaise
    date expiresAt
  }
  STORAGE_PROPERTY {
    ObjectId id
    ObjectId ownerId
    string propertyType
    number capacityKg
    number monthlyRentPaise
    string status
    number availabilityVersion
  }
  STORAGE_BOOKING {
    ObjectId id
    ObjectId propertyId
    ObjectId farmerId
    ObjectId ownerId
    date startDate
    date endDate
    number months
    number monthlyRentPaise
    string status
  }
```

### Initial collections

- **User:** role-limited public identity and credentials; password hashes are never returned by API responses.
- **RefreshSession:** hashed rotating refresh token, expiry, and revocation state; TTL index performs eventual cleanup.
- **CropListing:** farmer-owned listing with normalized kilograms and integer paise per quintal; status and location indexes support discovery. Inventory is decremented on offer acceptance.
- **BuyerRequirement:** buyer-owned purchase request with total, remaining, and fulfilled quantities, per-farmer limits, purchase terms, location, expiry, and status.
- **CropOffer:** links a buyer and farmer to a listing and optionally a requirement. `termsHistory` retains up to 20 negotiation turns. Acceptance stores the agreed quantity and price.
- **StorageProperty:** owner-managed active/inactive property with type, capacity in kg, monthly rent in paise, photos, and location. Exact address and pincode are omitted from public search/detail results.
- **StorageBooking:** monthly rental request with half-open UTC date range, requested capacity, a monthly-rent price snapshot, farmer/owner references, and pending/approved/rejected/cancelled status.

Offer acceptance, requirement closure, and storage booking request/approval/archive use MongoDB transactions. Storage approval increments a property availability version to serialize concurrent approvals, then checks for an approved date-range overlap before committing. The property is exclusively reserved for the whole period; pending requests do not reserve dates. A replica-set deployment is required. Future collections include sale settlement, payments, notifications, messages, reviews, market prices, reports, verifications, and audit logs. Transaction records must not cascade-delete.
