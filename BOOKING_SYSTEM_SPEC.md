# Moroccan Trip · Nature stays

This feature replaces the public hotel integration with direct, host-approved reservations for Moroccan inns, guesthouses, riads, lodges and camps. Guests pay the property on arrival. The site collects no card details, deposits or online payments for stays. There is no Shopify or external hotel provider dependency.

## Route and acceptance checklist

The interface accepts `?lang=ar`, `?lang=fr` and `?lang=en`. Property descriptions, room names and reviews remain in the language entered by their authors.

| Route | Expected behavior |
| --- | --- |
| `/stays` | Browse approved properties by destination, dates, guests and units. Combine price, rating, type and amenity filters. Switch to price pins on the map or save favourites in this browser. A new catalogue contains no fabricated inventory or reviews. |
| `/stays/[id]` | Compare room photos, capacity, beds, facilities, location, times, prices and cancellation terms. Sign in, review each night and the full amount in MAD, then send a request. Keep the MT reference. |
| `/dashboard/stays` | See this account’s bookings. View directions and contact details upon confirmation. Cancel within the permitted deadline, report an issue or review a completed stay. |
| `/host/stays` | An admin-approved host can submit their own properties, manage rooms, set prices and stock by date, view availability, accept or decline requests, record outcomes and reply to reviews. |
| `/admin/stays` | Administrators can approve, return or suspend listings, set commission, oversee bookings, handle complaints, moderate reviews, record settlement and inspect recent events and pending mail. |
| `/api/stays/notices` | Private, uncached booking notifications scoped to the current account. The bell shows up to 20 notices, unread first, and links to the exact reservation. |
| `/api/stays` | Authenticated JSON POST. The server rechecks account status, permissions, inputs, state transitions, prices and inventory. |
| `/hotels/*` | Redirect to the new search. Previous records stay in their original collections. The old provider APIs are removed. |
| `/dashboard/hotels`, `/admin/hotels` | Read-only archive. Show up to 200 recent records per source in scope. Changes to earlier reservations require support. |

## Operating decisions

- Admin review is mandatory for the first publication and for content edits. Stock and rate edits alone can go live immediately. Revisions prevent lost updates. Host submissions are separate from booking requests.
- Dates follow Africa/Casablanca. Checkout and the end of a seasonal period are exclusive. The maximum stay is 60 nights, starting up to 730 days ahead. An order covers 1–10 units of one room type, constrained by capacity. Separate room types require separate requests.
- The nightly rate is per room, rounded to a whole dirham after any discount. The site multiplies by the number of rooms, sums the nights and adds the fixed stay fee once. Undated prices are indicative. Set seasonal stock to zero to close nights. Date rules cannot overlap.
- Pending requests do not hold inventory. Only confirmation reserves rooms. A MongoDB transaction serializes changes per property, rechecks every night, and preserves the price and commission quoted at the time of the request. Pending requests past arrival cannot be confirmed. Hosts should decline stale requests.
- Guests may withdraw pending requests or cancel a confirmed stay through the agreed cutoff. Hosts and admins can cancel before checkout, record no-shows after the arrival date, and complete stays from the checkout date. Cancellation releases inventory. External bookings must be reflected manually in stock.
- In-app updates work independently of email. The bell refreshes once a minute while the stay pages are visible, on return to the page and after a booking action. Each recipient has a separate read state.
- One review per completed stay. Public results show visible review aggregates and daily occupied units. Guest and partner contacts are excluded from public listings.
- Commission starts at 0% for each property until an administrator sets an agreed rate. Only completed stays contribute to the balance. A settlement flag records offline collection. It transfers no funds.

## Deployment and checks

1. Use the existing NextAuth setup and a MongoDB replica set or sharded cluster with transaction and index permissions. The first write initializes indexes on `mt_stays`, `mt_stay_bookings`, `mt_stay_events` and `mt_stay_mail`. The standalone in-memory development fallback cannot process multi-document transactions.
2. Keep Preview test writes separate from live data. Verify environment targets, backups, login callbacks, and the existing Cloudinary upload preset before onboarding. Images use `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` and `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET`. Hero and partner artwork illustrate the service. Only host-supplied images should represent a bookable property.
3. For email, configure `BREVO_API_KEY`, `EMAIL_FROM` and `NEXT_PUBLIC_APP_URL` with a verified sender and the production origin. Never commit values. Vercel Preview suppresses sending. Reservation changes queue notices for both parties. After a production request with mail enabled, the server attempts delivery. Admins can manually retry unsent entries. Check the dashboard if mail is unavailable.
4. Run `npm ci`, `npm run typecheck`, `npm run test:smoke`, `npm run test:stays` and `npm run build`. The stay tests start an isolated MongoDB replica set and may download MongoDB on first run. They cover concurrent acceptance of the last units, closure boundaries, tampered totals, duplicate submissions, permissions, cancellations, reviews, disputes, settlement and mail records.
5. For a browser check, use separate host, administrator and traveller accounts in an isolated environment. Submit a property and room with photos, approve it, find it by dates and pin, request it on mobile, accept it, check the calendar and directions, cancel as guest, then verify the nights reopen. Test actual image delivery and mail separately with authorized recipients.
6. Before public launch verify the first partner’s address, photo rights, stock, prices, cancellation policy and commission agreement. Review any outstanding legacy bookings. Validate the map provider and search performance as the catalogue grows. The initial catalogue is filtered in the browser. A larger inventory will require server-side pagination and geographic filtering.

## Partner access

Travellers apply at `/stays/partner`; administrators review applications in `/admin/stays`. Only approved hosts can use `/host/stays` or create and manage listings. Existing owners of listings retain access to their records. Booking and public browsing remain available to ordinary travellers.
