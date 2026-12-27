# Current MVP Limitations

## Storage rental

- A rental reserves the entire property for month-boundary dates. The system does not divide capacity among simultaneous renters.
- Pending requests do not reserve dates. Availability search only excludes overlapping approved bookings, and owners decide which pending request to approve first.
- Approved bookings cannot be cancelled, amended, or automatically marked complete in the app. Archiving a property is blocked while an approved booking is current or future.
- Rent is recorded as a monthly price snapshot, but the platform does not collect rent, deposits, late fees, refunds, or signatures and does not generate a rental agreement.
- Capacity, rent, location, photos, and property condition are user supplied and are not independently verified. There is no inspection, insurance, climate-control, pest-control, or security assessment workflow.
- Search is district/taluka text matching; maps, proximity calculations, live availability calendars, notifications, and messaging are not implemented.
- Exact address and pincode are hidden in public discovery and shared only on approved booking records. There is no built-in phone/email contact channel.

## Marketplace and calculator

- Crop offer acceptance updates inventory but does not execute payment, delivery, tax, or sale settlement.
- Buyer and farmer offer, property, and account data have no seed/demo fixtures. New users must create accounts and listings.
- The storage-versus-sale calculator uses user-entered prices, monthly rent, duration, costs, and crop-loss assumptions. It is not live market data, financial advice, a price forecast, or a storage suitability assessment; taxes, financing, quality changes, and costs not entered are excluded.
- The app has no real-time chat, push/SMS/WhatsApp alerts, reviews, reports, dispute handling, or moderation console.

## Platform and deployment

- User identity, buyer businesses, and property ownership/suitability are not verified. Profile editing and a complete farmer/owner profile workflow remain incomplete.
- Image files are stored on the API's local filesystem. They are suitable for local development, but a free cloud instance can lose uploaded photos on restart or redeploy; durable object storage is not configured.
- API rate limiting is process-local and not shared across multiple API instances.
- No live cloud deployment is connected to this folder. The Vercel and Render files are deployment configuration; GitHub repository access, host accounts, secrets, final domain, and production smoke testing are still required.
- Free hosting quotas, sleeping behavior, storage limits, network policies, and pricing can change. Confirm current provider terms before launch.
