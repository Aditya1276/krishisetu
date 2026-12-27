# Free deployment (GitHub Pages + Render + MongoDB Atlas)

GitHub Pages serves the static React client, Render runs the Express API, and MongoDB Atlas hosts the database. The repository must be public for GitHub Pages on GitHub Free. `render.yaml` declares the API service. The Pages build uses the repository path `/krishisetu/` and a hash-based router so direct navigation and refresh work on the static host.

## Deploy steps

1. Use a public GitHub repository. Never commit `.env` or production secrets.
2. Create a MongoDB Atlas database on a tier that supports replica-set transactions. Configure a database user and allow the Render service to connect; use the provider's recommended IP/network policy.
3. In Render, create a Blueprint from the repository and apply `render.yaml`. Set `MONGODB_URI` to the Atlas connection string and `CLIENT_ORIGIN` to `https://aditya1276.github.io`. Confirm the generated JWT secrets are distinct and at least 32 characters.
4. In the GitHub repository, add the Actions variable `VITE_API_ORIGIN` with the Render API origin, such as `https://krishisetu-api.onrender.com` (no trailing slash). Ensure Pages uses GitHub Actions as its build and deployment source. The workflow deploys `client/dist` after pushes to `main`.
5. Verify `https://<render-host>/api/v1/health`, then exercise crop search and buyer requirements at `https://aditya1276.github.io/krishisetu/`.

Free-tier quotas, availability, and sleep behavior are controlled by the providers and can change. GitHub Pages and Render are different sites, so browser third-party-cookie restrictions may prevent refresh-cookie based login persistence after a reload. For production authentication, use a same-origin frontend/API proxy (the existing `vercel.json` configuration is an option) or custom same-site domains. `VITE_API_ORIGIN` is a public build-time URL, not a secret.

## Production gaps

- Render and Atlas still need to be configured in their dashboards; GitHub Pages can host only the frontend bundle and cannot run the Node API or database.
- Crop and storage images currently use local `server/uploads`. Render's free filesystem is ephemeral, so uploaded photos can disappear on restart/redeploy. Configure durable object storage and migrate existing paths before launch.
- Production rate limiting uses in-process memory; use shared storage before horizontal scaling.
- Verify the current free-tier transaction support, database storage/connection quotas, network policy, HTTPS, cookie behavior, and provider terms before inviting users. Do not place secrets in the repository.
