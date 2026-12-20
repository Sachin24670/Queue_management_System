# QueueLess frontend

## Setup

1. Copy `.env.example` to `.env`.
2. Set `VITE_API_URL` and `VITE_SOCKET_URL` if the backend is not running on
   `localhost:5000`.
3. Install dependencies with `npm install`.
4. Start the frontend with `npm run dev`.

The backend must be running and configured to allow the frontend origin through
`CLIENT_URL`.
When deploying, configure the web host to serve `index.html` as the fallback
for these client-side routes.

## Pages

- `/` — browse active queues and join one as a guest.
- `/ticket/:accessToken` — privately track a ticket and cancel it while waiting.
- `/admin/login` and `/admin/register` — administrator authentication.
- `/admin` — manage owned queues and tickets; requires an admin JWT.

Feature-specific API requests live in `src/handlers/`. The route views are in
`src/pages/`, and shared navigation is in `src/components/`.

Administrators can generate and download a QR code from a queue’s dashboard.
Scanning it opens that queue’s reservation form. QR links use the current
browser origin by default; set `VITE_PUBLIC_APP_URL` when the customer-facing
URL differs. For scans from another device during local development, use a
LAN-accessible frontend URL instead of `localhost`.

Run `npm run lint` and `npm run build` to validate the frontend.
