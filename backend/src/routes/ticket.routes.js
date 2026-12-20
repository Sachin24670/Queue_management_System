import { Router } from "express";

import {
  joinQueue,
  trackTicket,
  cancelTicket,
} from "../controller/ticket.controller.js";

const ticketRouter = Router();

ticketRouter.post("/queues/:queueId/join", joinQueue);

ticketRouter.get("/track/:accessToken", trackTicket);

ticketRouter.delete("/track/:accessToken", cancelTicket);

export default ticketRouter;
