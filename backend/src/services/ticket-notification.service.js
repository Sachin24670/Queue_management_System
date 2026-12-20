import Ticket from "../models/ticket.model.js";

import { emitTicketEvent, emitQueueEvent } from "../socket/index.js";

export const refreshQueuePositions = async (queueId) => {
  const tickets = await Ticket.find({
    queueId,
    status: "waiting",
  })
    .sort({ tokenNumber: 1 })
    .select("_id tokenNumber");

  for (let index = 0; index < tickets.length; index++) {
    const ticket = tickets[index];

    if (index <= 5) {
      const claimed = await Ticket.findOneAndUpdate(
        {
          _id: ticket._id,
          notifiedAtFiveAhead: false,
        },
        {
          $set: { notifiedAtFiveAhead: true },
        },
        { new: true },
      );

      if (claimed && index > 2) {
        emitTicketEvent(ticket._id, "ticket:threshold", {
          threshold: 5,
          peopleAhead: index,
          tokenNumber: ticket.tokenNumber,
        });
      }
    }

    if (index <= 2) {
      const claimed = await Ticket.findOneAndUpdate(
        {
          _id: ticket._id,
          notifiedAtTwoAhead: false,
        },
        {
          $set: { notifiedAtTwoAhead: true },
        },
        { new: true },
      );

      if (claimed) {
        emitTicketEvent(ticket._id, "ticket:threshold", {
          threshold: 2,
          peopleAhead: index,
          tokenNumber: ticket.tokenNumber,
        });
      }
    }

    emitTicketEvent(ticket._id, "ticket:position", {
      tokenNumber: ticket.tokenNumber,
      peopleAhead: index,
      status: "waiting",
    });
  }

  emitQueueEvent(queueId, "queue:updated", {
    waitingCount: tickets.length,
  });

  return tickets.length;
};
