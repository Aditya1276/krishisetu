# Security Notes

- Passwords are bcrypt-hashed; public responses exclude credential and token-session fields.
- Access JWTs are short-lived; refresh tokens are random, rotated on use, stored as hashes, and sent only in HttpOnly cookies.
- Refresh/logout use a same-site cookie, an explicit custom request header, and an allow-listed client origin.
- Role checks and resource ownership checks execute in server middleware/routes.
- Helmet, rate limiting, request schema validation, restrictive CORS, bounded pagination, and centralized error responses are enabled.
- Crop image uploads are limited to 5 files of 5 MB each, restricted to JPEG/PNG/WebP, checked against file signatures, and stored with random filenames. Static responses set `X-Content-Type-Options: nosniff`.
- Set distinct high-entropy JWT secrets in deployment. Never commit `.env`.
- Production must use HTTPS and secure cookies. Configure a trusted proxy only when required by the deployment platform.
- Local uploads are not durable across ephemeral deployments; production should move them to a persistent object-storage provider and consider image re-encoding.
- Payment processing is not enabled in this MVP.
