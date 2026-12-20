import mongoose from "mongoose";
import Queue from "../models/queue.model.js";
import Ticket from "../models/ticket.model.js";
import { refreshQueuePositions } from "../services/ticket-notification.service.js";
import { emitTicketEvent } from "../socket/index.js";
import {
  generateAccessToken,
  hashAccessToken,
} from "../utils/generateAccessToken.js";

const isValidAccessToken = (accessToken) =>
  typeof accessToken === "string" && /^[a-f\d]{64}$/i.test(accessToken);

const getTicketResponse = (ticket, queueName) => ({
  id: ticket._id,
  queueId: ticket.queueId,
  ...(queueName ? { queueName } : {}),
  customerName: ticket.customerName,
  tokenNumber: ticket.tokenNumber,
  status: ticket.status,
  createdAt: ticket.createdAt,
  calledAt: ticket.calledAt,
  completedAt: ticket.completedAt,
});

const findOwnedQueue = async (queueId, adminId) => {
  if (!mongoose.isValidObjectId(queueId)) {
    return { error: "invalid-id" };
  }

  const queue = await Queue.findOne({ _id: queueId, createdBy: adminId });
  return queue ? { queue } : { error: "not-found" };
};

const sendQueueError = (res, error) => {
  if (error === "invalid-id") {
    res.status(400).json({ success: false, message: "Invalid queue ID" });
    return;
  }

  res.status(404).json({ success: false, message: "Queue not found" });
};

export const joinQueue = async (req, res) => {
  const { queueId } = req.params;
  const { customerName, customerPhone } = req.body ?? {};

  if (!mongoose.isValidObjectId(queueId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid queue ID",
    });
  }

  if (
    typeof customerName !== "string" ||
    customerName.trim().length < 1 ||
    customerName.trim().length > 100
  ) {
    return res.status(400).json({
      success: false,
      message: "Customer name must contain 1 to 100 characters",
    });
  }

  if (
    customerPhone !== undefined &&
    customerPhone !== null &&
    (typeof customerPhone !== "string" || customerPhone.trim().length > 20)
  ) {
    return res.status(400).json({
      success: false,
      message: "Customer phone must be a string of at most 20 characters",
    });
  }

  const queue = await Queue.findOneAndUpdate(
    { _id: queueId, status: "active" },
    { $inc: { lastTokenNumber: 1 } },
    { new: true },
  );

  if (!queue) {
    return res.status(404).json({
      success: false,
      message: "Active queue not found",
    });
  }

  const accessToken = generateAccessToken();
  const ticket = await Ticket.create({
    queueId: queue._id,
    customerName: customerName.trim(),
    customerPhone: customerPhone?.trim() || null,
    tokenNumber: queue.lastTokenNumber,
    accessTokenHash: hashAccessToken(accessToken),
  });

  const waitingCount = await refreshQueuePositions(queue._id);

  res.status(201).json({
    success: true,
    message: "Joined queue successfully",
    ticket: getTicketResponse(ticket, queue.name),
    accessToken,
    trackingPath: `/api/v1/tickets/track/${accessToken}`,
    waitingCount,
  });
};

export const trackTicket = async (req, res) => {
  const { accessToken } = req.params;

  if (!isValidAccessToken(accessToken)) {
    return res.status(404).json({
      success: false,
      message: "Ticket not found",
    });
  }

  const ticket = await Ticket.findOne({
    accessTokenHash: hashAccessToken(accessToken),
  });

  if (!ticket) {
    return res.status(404).json({
      success: false,
      message: "Ticket not found",
    });
  }

  const [queue, peopleAhead] = await Promise.all([
    Queue.findById(ticket.queueId).select("name status"),
    ticket.status === "waiting"
      ? Ticket.countDocuments({
          queueId: ticket.queueId,
          status: "waiting",
          tokenNumber: { $lt: ticket.tokenNumber },
        })
      : Promise.resolve(null),
  ]);

  res.status(200).json({
    success: true,
    ticket: {
      ...getTicketResponse(ticket, queue?.name),
      queueStatus: queue?.status ?? null,
      peopleAhead,
    },
  });
};

export const cancelTicket = async (req, res) => {
  const { accessToken } = req.params;

  if (!isValidAccessToken(accessToken)) {
    return res.status(404).json({
      success: false,
      message: "Ticket not found",
    });
  }

  const tokenHash = hashAccessToken(accessToken);
  const ticket = await Ticket.findOneAndUpdate(
    { accessTokenHash: tokenHash, status: "waiting" },
    { $set: { status: "cancelled" } },
    { new: true },
  );

  if (!ticket) {
    const existingTicket = await Ticket.exists({ accessTokenHash: tokenHash });

    return res.status(existingTicket ? 409 : 404).json({
      success: false,
      message: existingTicket
        ? "Only waiting tickets can be cancelled"
        : "Ticket not found",
    });
  }

  emitTicketEvent(ticket._id, "ticket:cancelled", {
    tokenNumber: ticket.tokenNumber,
    status: ticket.status,
  });
  const waitingCount = await refreshQueuePositions(ticket.queueId);

  res.status(200).json({
    success: true,
    message: "Ticket cancelled successfully",
    ticket: getTicketResponse(ticket),
    waitingCount,
  });
};

export const getQueueTickets = async (req, res) => {
  const { queueId } = req.params;
  const result = await findOwnedQueue(queueId, req.admin._id);

  if (result.error) {
    return sendQueueError(res, result.error);
  }

  const tickets = await Ticket.find({ queueId })
    .select(
      "customerName customerPhone tokenNumber status createdAt calledAt completedAt",
    )
    .sort({ tokenNumber: 1 });

  res.status(200).json({
    success: true,
    count: tickets.length,
    tickets,
  });
};

export const callNextTicket = async (req, res) => {
  const { queueId } = req.params;
  const result = await findOwnedQueue(queueId, req.admin._id);

  if (result.error) {
    return sendQueueError(res, result.error);
  }

  if (result.queue.status !== "active") {
    return res.status(409).json({
      success: false,
      message: "Inactive queues cannot call the next ticket",
    });
  }

  if (result.queue.currentlyServingTicket) {
    return res.status(409).json({
      success: false,
      message: "Complete or skip the currently serving ticket first",
    });
  }

  const nextTicket = await Ticket.findOne({
    queueId,
    status: "waiting",
  }).sort({ tokenNumber: 1 });

  if (!nextTicket) {
    return res.status(404).json({
      success: false,
      message: "No waiting tickets",
    });
  }

  const lockedQueue = await Queue.findOneAndUpdate(
    {
      _id: queueId,
      createdBy: req.admin._id,
      status: "active",
      currentlyServingTicket: null,
    },
    { $set: { currentlyServingTicket: nextTicket._id } },
    { new: true },
  );

  if (!lockedQueue) {
    return res.status(409).json({
      success: false,
      message: "Another administrator is already calling or serving a ticket",
    });
  }

  let ticket;
  try {
    ticket = await Ticket.findOneAndUpdate(
      {
        _id: nextTicket._id,
        queueId,
        status: "waiting",
      },
      { $set: { status: "called", calledAt: new Date() } },
      { new: true },
    );
  } catch (error) {
    await Queue.findOneAndUpdate(
      { _id: queueId, currentlyServingTicket: nextTicket._id },
      { $set: { currentlyServingTicket: null } },
    );
    throw error;
  }

  if (!ticket) {
    await Queue.findOneAndUpdate(
      { _id: queueId, currentlyServingTicket: nextTicket._id },
      { $set: { currentlyServingTicket: null } },
    );
    return res.status(409).json({
      success: false,
      message: "Ticket status changed; try calling the next ticket again",
    });
  }

  emitTicketEvent(ticket._id, "ticket:called", {
    tokenNumber: ticket.tokenNumber,
    status: ticket.status,
  });
  await refreshQueuePositions(queueId);

  res.status(200).json({
    success: true,
    message: "Next ticket called successfully",
    ticket,
  });
};

export const completeTicket = async (req, res) => {
  const { queueId, ticketId } = req.params;
  const result = await findOwnedQueue(queueId, req.admin._id);

  if (result.error) {
    return sendQueueError(res, result.error);
  }

  if (!mongoose.isValidObjectId(ticketId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid ticket ID",
    });
  }

  const ticket = await Ticket.findOneAndUpdate(
    { _id: ticketId, queueId, status: "called" },
    { $set: { status: "completed", completedAt: new Date() } },
    { new: true },
  );

  if (!ticket) {
    return res.status(404).json({
      success: false,
      message: "Currently called ticket not found",
    });
  }

  await Queue.findOneAndUpdate(
    { _id: queueId, currentlyServingTicket: ticket._id },
    { $set: { currentlyServingTicket: null } },
  );
  emitTicketEvent(ticket._id, "ticket:completed", {
    tokenNumber: ticket.tokenNumber,
    status: ticket.status,
  });
  await refreshQueuePositions(queueId);

  res.status(200).json({
    success: true,
    message: "Ticket completed successfully",
    ticket,
  });
};

export const skipTicket = async (req, res) => {
  const { queueId, ticketId } = req.params;
  const result = await findOwnedQueue(queueId, req.admin._id);

  if (result.error) {
    return sendQueueError(res, result.error);
  }

  if (!mongoose.isValidObjectId(ticketId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid ticket ID",
    });
  }

  const ticket = await Ticket.findOneAndUpdate(
    { _id: ticketId, queueId, status: { $in: ["waiting", "called"] } },
    { $set: { status: "skipped" } },
    { new: true },
  );

  if (!ticket) {
    return res.status(404).json({
      success: false,
      message: "Waiting or called ticket not found",
    });
  }

  await Queue.findOneAndUpdate(
    { _id: queueId, currentlyServingTicket: ticket._id },
    { $set: { currentlyServingTicket: null } },
  );
  emitTicketEvent(ticket._id, "ticket:skipped", {
    tokenNumber: ticket.tokenNumber,
    status: ticket.status,
  });
  await refreshQueuePositions(queueId);

  res.status(200).json({
    success: true,
    message: "Ticket skipped successfully",
    ticket,
  });
};