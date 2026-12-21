# QueueLess

QueueLess is a full-stack digital queue management application. Customers can join an active queue, receive a private tracking ticket, and follow their position live. Administrators can create and manage queues, call the next customer, and complete or skip tickets.

## Features

### Customer experience

- Browse and search active queues
- Join a queue without creating an account
- Receive a unique token number and private tracking link
- View live queue position through Socket.IO
- Receive in-page alerts when approaching the front (five or two people ahead)
- Copy the private ticket link or cancel a waiting ticket
- Join a specific queue through a QR code or direct `/join/:queueId` link

### Administrator experience

- Register and sign in
- Create, rename, and describe queues
- Open or pause queues
- View waiting and historical tickets
- Call the next ticket
- Mark a called ticket as completed or skipped
- Generate, copy, and download a queue-specific QR code
- Receive live queue updates for ticket joins, cancellations, and status changes

## Technologies used

### Frontend

- React 19
- Vite 8
- React Router DOM 7
- Axios
- Socket.IO Client
- Tailwind CSS 4
- Lucide React
- `qrcode.react`
- React Hot Toast

### Backend

- Node.js
- Express 5
- MongoDB
- Mongoose
- Socket.IO
- JSON Web Tokens
- bcryptjs
- cookie-parser
- CORS
- Helmet

## Application architecture

```text
Browser / React client
        |
        | REST API (Axios)
        | Real-time events (Socket.IO)
        v
Express API and Socket.IO server
        |
        v
MongoDB (Mongoose models)
```

The frontend is split into route pages, reusable layout components, and API handlers. The backend uses controllers, routes, middleware, Mongoose models, services, and a Socket.IO module:

- **Frontend pages:** customer queue discovery, private ticket tracking, and administrator login/dashboard
- **Backend routes:** public queues, customer tickets, administrator authentication, and queue/ticket management
- **Database models:** Admin, Queue, and Ticket
- **Real-time communication:** live ticket position, threshold notifications, and queue refresh events
- **Authentication:** JWT-protected administrator routes
- **Ticket privacy:** private access tokens are stored as hashes rather than the original token

## Prerequisites

Install these before setup:

- Node.js 18 or newer
- npm
- MongoDB Community Server or a MongoDB Atlas connection string

## Setup and installation

Clone the repository and install frontend and backend dependencies:

```powershell
git clone https://github.com/Sachin24670/Queue_management_System.git
cd Queue_management_System

cd backend
npm install
Copy-Item .env.example .env

cd ..\frontend
npm install
Copy-Item .env.example .env
```

### Backend environment

Configure `backend\.env`:

```dotenv
PORT=5000
CLIENT_URL=http://localhost:5173
MONGO_URI=mongodb://127.0.0.1:27017/queueless
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=1d
```

- `PORT` is the backend port.
- `CLIENT_URL` must match the frontend origin allowed by CORS and Socket.IO.
- `MONGO_URI` should point to your local MongoDB database or MongoDB Atlas cluster.
- `JWT_SECRET` should be a strong, private value.

### Frontend environment

Configure `frontend\.env`:

```dotenv
VITE_API_URL=http://localhost:5000/api/v1
VITE_SOCKET_URL=http://localhost:5000

# Optional public origin used in generated QR links
# VITE_PUBLIC_APP_URL=https://queues.example.com
```

When testing QR codes from another device, set `VITE_PUBLIC_APP_URL` to a frontend URL reachable from that device and ensure `CLIENT_URL` also allows that origin.

## Running the application

Start MongoDB, then open two terminals.

### Terminal 1: backend

```powershell
cd backend
npm run dev
```

The API will normally run at `http://localhost:5000`.

### Terminal 2: frontend

```powershell
cd frontend
npm run dev
```

Open the Vite URL shown in the terminal, normally `http://localhost:5173`.

## Quick demonstration

1. Open `http://localhost:5173/admin/register` and create an administrator account.
2. Sign in and create a queue in the business dashboard.
3. Open the queue's **QR code** dialog, copy or download the link, and open it in the customer view or another device.
4. Enter a customer name to join the queue.
5. Keep the private ticket page open and watch the live position update.
6. Return to the dashboard to call the next ticket, then complete or skip it.
7. Pause the queue to stop new customers from joining, or reopen it when ready.

### Frontend routes

| Route | Purpose |
| --- | --- |
| `/` | Browse active queues and join one |
| `/join/:queueId` | Open a specific queue from a QR code or shared link |
| `/ticket/:accessToken` | Privately track or cancel a ticket |
| `/admin/login` | Administrator login |
| `/admin/register` | Administrator registration |
| `/admin` | Protected queue management dashboard |

## Screenshots

### Administrator dashboard

![QueueLess administrator dashboard](screenshots/admin-dashboard.png)

Administrators can view queue metrics, call the next ticket, complete or skip tickets, pause or open queues, and generate QR codes.

### QR code sharing

![QueueLess queue QR code](screenshots/queue-qr-code.png)

Each active queue can generate a private customer link and a downloadable QR code.

### Customer join flow

![Join QueueLess queue](screenshots/join-queue.png)

Customers enter their name and optional phone number to reserve a place in the queue.

### Live private ticket

![QueueLess private ticket tracking](screenshots/customer-ticket.png)

The private ticket page shows the customer's token, live position, status, copy-link action, and cancellation option.

## AI development experience

I used **Code0** as an AI-assisted development tool throughout the build. It helped turn implementation ideas into concrete code, identify integration points across the React and Express codebases, and support debugging and validation work. Code0 was used as a coding partner: I reviewed, tested, and adjusted generated changes before integrating them.

Specific tasks where I used Code0:

1. **Creating dependency graphs:** mapped relationships among React components, API handlers, Express routes/controllers, middleware, services, and Mongoose models.
2. **Visualizing the Git tree:** reviewed repository structure and change history to better understand module boundaries and feature organization.
3. **Finding features and files:** located relevant pages, handlers, routes, controllers, models, and configuration files while navigating the codebase.
4. **Full-stack data flow:** designed and implemented the queue and ticket data flow across React handlers, Express controllers, and Mongoose models.
5. **Real-time updates:** implemented and debugged Socket.IO authentication and room events for ticket positions, threshold alerts, and queue refreshes.

## Validation

Frontend validation:

```powershell
cd frontend
npm run lint
npm run build
```

The backend package does not currently define an automated test script. API changes should be checked through the running application or with an HTTP/Socket.IO test client.
