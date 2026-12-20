import { Router } from "express";
import { protect } from "../middleware/auth.middleware.js";

import {
  createQueue,
  getAdminQueues,
  getQueueById,
  updateQueue,
  updateQueueStatus,
} from "../controller/queue.controller.js";

const queueRouter = Router();

queueRouter.use(protect);

queueRouter.post("/", createQueue);
queueRouter.get("/", getAdminQueues);
queueRouter.get("/:queueId", getQueueById);
queueRouter.patch("/:queueId", updateQueue);
queueRouter.patch("/:queueId/status", updateQueueStatus);

export default queueRouter;
