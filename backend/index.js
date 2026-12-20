import express from "express";
import http from "node:http";

import cookieParser from "cookie-parser";
import helmet from "helmet";
import cors from "cors";

import connectDB from "./src/config/mongoDB.config.js";
import { configDotenv } from "./src/config/dotenv.config.js";

import adminRouter from "./src/routes/admin.routes.js";
import queueRouter from "./src/routes/queue.routes.js";
import healthRouter from "./src/routes/health.routes.js";
import ticketRouter from "./src/routes/ticket.routes.js";
import adminTicketRouter from "./src/routes/admin-ticket.routes.js";
import publicQueueRouter from "./src/routes/public-queue.routes.js";

import { initializeSocket } from "./src/socket/index.js";

import { notFound, errorHandler } from "./src/middleware/error.middleware.js";

const app = express();

await configDotenv();

app.use(helmet());

app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  }),
);

app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

app.use("/api/v1/health", healthRouter);

app.use("/api/v1/admin/auth", adminRouter);

app.use("/api/v1/admin/queues", queueRouter);

app.use("/api/v1/admin/queues", adminTicketRouter);

app.use("/api/v1/queues", publicQueueRouter);

app.use("/api/v1/tickets", ticketRouter);

app.use(notFound);
app.use(errorHandler);

const server = http.createServer(app);

const startServer = async () => {
  try {
    await connectDB();

    initializeSocket(server);

    const PORT = process.env.PORT || 5000;

    server.listen(PORT, () => {
      console.log(`QueueLess API running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed");
    process.exit(1);
  }
};

startServer();
