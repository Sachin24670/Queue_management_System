import { Router } from "express";

import { protect } from "../middleware/auth.middleware.js";

import {
  getQueueTickets,
  callNextTicket,
  completeTicket,
  skipTicket,
} from "../controller/ticket.controller.js";

const adminTicketRouter = Router();

adminTicketRouter.use(protect);

adminTicketRouter.get("/:queueId/tickets", getQueueTickets);

adminTicketRouter.post("/:queueId/call-next", callNextTicket);

adminTicketRouter.patch("/:queueId/tickets/:ticketId/complete", completeTicket);

adminTicketRouter.patch("/:queueId/tickets/:ticketId/skip", skipTicket);

export default adminTicketRouter;
