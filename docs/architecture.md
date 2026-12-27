# KrishiSetu Architecture

```mermaid
flowchart LR
  Browser[React + Vite mobile-first client] -->|JSON REST /api/v1| Express[Express API]
  Express --> Auth[JWT access + rotating HttpOnly refresh session]
  Express --> Validation[Zod validation and role/ownership guards]
  Express --> Mongo[(MongoDB / Mongoose)]
  Mongo --> Users[Users and refresh sessions]
  Mongo --> Crops[Crop listings with normalized quantities and geospatial location]
  Mongo --> Buyer[Buyer requirements and negotiated offers]
  Mongo --> Storage[Storage properties and month-based bookings]
```

The browser keeps the short-lived access token in application memory and sends it as a bearer token. A same-site HttpOnly cookie carries only the refresh token. Refresh requests require a custom request header and are restricted by CORS; refresh tokens are rotated and stored only as hashes. Public crop discovery exposes active listing details and approximate district-level location, not a farmer's exact private coordinates.

The API owns authorization and validation. The client is a presentation layer and does not determine role permissions. Crop sale acceptance and storage booking decisions use MongoDB transactions and require a replica set. Domain modules are kept small and separated into models, routes, middleware, services, and shared utilities. In the prepared Vercel/Render deployment, Vercel proxies API and upload paths to the Render service so refresh cookies remain same-origin in the browser.
