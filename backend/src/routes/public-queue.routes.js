import { Router } from "express";
import { getActiveQueues } from "../controller/queue.controller.js";

const publicQueueRouter = Router();

publicQueueRouter.get("/", getActiveQueues);

export default publicQueueRouter;
