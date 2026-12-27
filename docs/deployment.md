# Free deployment (Vercel + Render + MongoDB Atlas)

This project is prepared for a GitHub-connected Vercel static client, Render Node API, and MongoDB Atlas free database tier. GitHub stores the source; Vercel serves the React app; Render runs the Express API. `vercel.json` proxies `/api/*` and `/uploads/*` to the Render API so browser requests and the strict refresh cookie stay on the frontend origin. `render.yaml` declares the free API service.

## Deploy steps

1. Push the project to a GitHub repository. Keep it private unless you intentionally want the source public; never commit `.env` or production secrets.
2. Create a MongoDB Atlas database on a tier that supports replica-set transactions. Configure a database user and allow the Render service to connect; use the provider's recommended IP/network policy.
3. In Render, create a Blueprint from the GitHub repository and apply `render.yaml`. Set `MONGODB_URI` to the Atlas connection string and `CLIENT_ORIGIN` to the final Vercel production origin, such as `https://krishisetu.vercel.app`. Confirm the generated JWT secrets are distinct and at least 32 characters.
4. In Vercel, import the same GitHub repository with the repository root as the project root. Set `VITE_API_ORIGIN` to an empty value (or omit it), then deploy. The configured proxy expects the Render service hostname `krishisetu-api.onrender.com`; update `vercel.json` if Render assigns a different hostname and redeploy.
5. Set the exact Vercel production origin as Render's `CLIENT_ORIGIN`. Verify `https://<render-host>/api/v1/health`, then exercise registration, refresh after page reload, property images, and a storage-booking approval through the Vercel origin.

Both host dashboards and their current free-tier limits control availability, quotas, and sleep behavior; a free Render service may spin down between requests. Provider pricing/terms can change. This configuration chooses Vercel and Render rather than Firebase Hosting or Netlify because the Vercel rewrite keeps this app's refresh-cookie API calls and uploads same-origin.

## Production gaps

- No hosted deployment has been created from this workspace. It is a folder-backed project without a Git remote; GitHub, Vercel, Render, and Atlas project/account access and the final public frontend origin are not connected here.
- Crop and storage images currently use local `server/uploads`. Render's free filesystem is ephemeral, so uploaded photos can disappear on restart/redeploy. Configure durable object storage and migrate existing paths before launch.
- Production rate limiting uses in-process memory; use shared storage before horizontal scaling.
- Verify the current free-tier transaction support, database storage/connection quotas, network policy, HTTPS, cookie behavior, and provider terms before inviting users. Do not place secrets in the repository.
