# MoroccanTrip Mobile API (v1)

This branch adds a read-only API surface for the future mobile client. It reads the existing MongoDB/Mongoose collections and existing website helper logic. It does not create a new database, user store, or production deployment.

Base URL after this branch is reviewed, merged and deployed:

`https://moroccantrip.net/api/mobile/v1`

## Public GET routes

| Route | Purpose |
|---|---|
| `GET /home` | Published hero slides, featured destinations, activities, camping places and affiliate products |
| `GET /destinations?page=1&limit=12&q=` | Published destination directory |
| `GET /destinations/:slug` | Published destination details and its existing linked content |
| `GET /activities?page=1&limit=12&q=&category=&location=&type=` | Published affiliate activities |
| `GET /activities/:slug` | Published activity detail, including the official partner URL |
| `GET /camping?page=1&limit=12&q=&location=&category=&type=&feature=` | Published camping directory |
| `GET /products?page=1&limit=12&q=&category=&brand=&location=&tag=` | Published affiliate product catalog |
| `GET /products/:slug` | Published affiliate product detail |
| `GET /agencies?page=1&limit=12&q=&city=` | Existing agency profiles |
| `GET /trips?page=1&limit=12&q=&destination=` | Active upcoming agency trips |
| `GET /listings?page=1&limit=12&q=&category=&location=&type=sale\|rental` | Existing active marketplace sale/rental listings |
| `GET /travel-partners?page=1&limit=12&q=` | Upcoming travel-partner posts; phone number and gender are intentionally excluded |

List routes return `{ data, pagination: { page, limit, total, pages } }`. The home route returns `{ data: { heroSlides, destinations, activities, camping, products }, localeSupport }`. Public endpoints use short shared-cache headers; authenticated endpoints must never use these public cache headers.

## Booking and attribution

Activity details return the stored `affiliateUrl`. The mobile client must preserve the website's Viator attribution by opening that exact stored URL (do not construct or rewrite it). Before opening, send `POST /api/activities/:id/analytics` with `{ "event": "book_click" }` to retain the existing activity click counter. This is a redirect/partner checkout flow, not an in-app Viator payment checkout.

Affiliate product details and camping entries similarly expose the official partner URL. Existing analytics routes remain available for their current models.

## Not implemented by this branch

- Mobile login/register/refresh/logout and bearer-token authorization. Existing website authentication is NextAuth and must be bridged to the same User collection before user-specific mobile features are enabled.
- Booking request and reservation writes from mobile.
- Cash-on-delivery orders, seller inventory/order management and delivery tracking. Existing AffiliateProduct records are affiliate products; Listing is an active sale/rental lead listing, not a COD order system.
- Hotels/riads and a dedicated local-guide profile/availability model. These domains are not represented by dedicated models in the inspected current website schema.
- Google OAuth native redirect handling and push notification subscriptions.

Do not connect the mobile app directly to MongoDB. Keep the website's database, admin dashboard, auth, validation and business rules authoritative. All future write endpoints must validate input, enforce authentication/ownership/role permissions and use existing models/services.
