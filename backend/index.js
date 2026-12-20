import express from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import cors from "cors";

import connectDB from "./src/config/mongoDB.config.js";
import { configDotenv } from "./src/config/dotenv.config.js";

import adminRouter from "./src/routes/admin.routes.js";
import queueRouter from "./src/routes/queue.routes.js";
import healthRouter from "./src/routes/health.routes.js";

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

app.use(notFound);
app.use(errorHandler);

const startServer = async () => {
  try {
    await connectDB();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log(`QueueLess API running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
