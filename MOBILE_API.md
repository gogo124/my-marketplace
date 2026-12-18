# MoroccanTrip Mobile API (v1)

This branch adds a versioned mobile API surface for the future mobile client. It reads and writes only to the existing MongoDB/Mongoose database and existing User collection. It does not create a second production database or replace website authentication. Nothing in this branch is merged or deployed by this PR.

Base URL after review, merge and deployment:

`https://moroccantrip.net/api/mobile/v1`

## Public GET routes

| Route | Purpose |
|---|---|
| `GET /home` | Published hero slides, featured destinations, activities, camping places and affiliate products |
| `GET /destinations?page=1&limit=12&q=` | Published destination directory |
| `GET /destinations/:slug` | Published destination details and existing linked content |
| `GET /activities?page=1&limit=12&q=&category=&location=&type=` | Existing website-managed affiliate activities |
| `GET /activities/:slug` | Existing website-managed activity detail |
| `GET /viator/activities?page=1&limit=12&q=&currency=EUR&language=en` | Live Viator product search for Morocco |
| `GET /viator/activities/:productCode` | Live Viator product details |
| `GET /viator/activities/:productCode/availability` | Viator availability schedules |
| `GET /camping?page=1&limit=12&q=&location=&category=&type=&feature=` | Published camping directory |
| `GET /products?page=1&limit=12&q=&category=&brand=&location=&tag=` | Published affiliate product catalog |
| `GET /products/:slug` | Published affiliate product detail |
| `GET /agencies?page=1&limit=12&q=&city=` | Existing agency profiles |
| `GET /trips?page=1&limit=12&q=&destination=` | Active upcoming agency trips |
| `GET /listings?page=1&limit=12&q=&category=&location=&type=sale%7Crental` | Existing active marketplace sale/rental listings |
| `GET /travel-partners?page=1&limit=12&q=` | Upcoming travel-partner posts; phone number, gender and interested-user IDs are intentionally excluded |

List routes return `{ data, pagination: { page, limit, total, pages } }`. The home route returns `{ data: { heroSlides, destinations, activities, camping, products }, localeSupport }`. Public endpoints use short shared-cache headers; user-specific endpoints use `Cache-Control: no-store`.

## Viator affiliate integration

The mobile API calls the Viator Partner API server-side. It resolves Morocco's destination ID from Viator's taxonomy, caches that mapping in process memory for 24 hours, and searches the Morocco destination using `POST /partner/products/search`. The website uses `VIATOR_SANDBOX_API_KEY` in Preview/Development and `VIATOR_PRODUCTION_API_KEY` in Production; neither key is returned to the client.

Search currency is limited to the currencies accepted by the Viator product-search API (EUR, USD, GBP, AUD, CAD and CHF); EUR is the default. Do not label these prices as MAD. Product details return Viator's own `productUrl`, including the affiliate tracking parameters; the app must open that exact URL without rebuilding it.

The availability route returns schedule data. It is not a guarantee of live inventory at checkout. For an affiliate partner, the customer completes the transaction on Viator; booking/checkout endpoints are not available to ordinary affiliate access. Do not simulate an in-app Viator checkout.

## Mobile authentication

- `POST /auth/register` — creates a normal website User record in the same MongoDB database and returns mobile tokens.
- `POST /auth/login` — verifies the existing bcrypt password hash for the same website User.
- `POST /auth/refresh` — rotates a one-time refresh token and returns a new short-lived access token.
- `POST /auth/logout` — revokes the supplied refresh token.
- `GET /auth/me` — verifies a Bearer access token and reloads the current user/role from MongoDB.

Access tokens are HS256 JWTs with a 15-minute lifetime. Refresh tokens are random opaque values with a 30-day lifetime; only SHA-256 hashes are stored in the new `MobileSession` collection in the existing MongoDB database. Refresh tokens rotate on use and are revoked on logout. User account status and role are reloaded from the existing User record for authenticated profile requests.

**Required production configuration:** add `MOBILE_JWT_SECRET` to the website's Vercel environment variables before deploying this branch. Generate a new random secret of at least 32 characters (prefer 48 random bytes). Never use the example placeholder and never put the secret in the mobile app bundle. Do not reuse the NextAuth secret. The same value must be available to all production instances.

Login and registration are rate-limited using the website's existing rate-limit helper. Google native OAuth/deep-link return handling is not yet included.

## Other affiliate attribution

Website-managed activity details return the stored `affiliateUrl`. The mobile client must preserve that exact URL. Existing activity click analytics remain available. Affiliate product details and camping entries similarly expose their official partner URLs.

## Not implemented by this branch

- Native Google OAuth flow, push-notification subscriptions and device-token management.
- User-specific booking history, favorite writes, local-guide requests and accommodation reservations. There is no complete shared booking/reservation model/API in the inspected website yet.
- Cash-on-delivery orders, seller inventory/order management and delivery tracking. Existing AffiliateProduct records are affiliate products; Listing is an active sale/rental lead listing, not a COD order system.
- Hotels/riads and a dedicated local-guide profile/availability model. These domains are not represented by dedicated models in the inspected current website schema.

Do not connect the mobile app directly to MongoDB. Keep the website's database, admin dashboard, auth, validation and business rules authoritative. Future write endpoints must validate inputs, enforce ownership/role permissions and reuse existing services/models wherever available.
