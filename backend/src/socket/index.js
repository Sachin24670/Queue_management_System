import { Server } from "socket.io";
import jwt from "jsonwebtoken";

import Admin from "../models/admin.model.js";
import Queue from "../models/queue.model.js";
import Ticket from "../models/ticket.model.js";

import { hashAccessToken } from "../utils/generateAccessToken.js";

let io;

export const initializeSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL,
      methods: ["GET", "POST"],
    },
  });

  io.use(async (socket, next) => {
    try {
      const { adminToken, ticketAccessToken } = socket.handshake.auth || {};

      if (adminToken) {
        const decoded = jwt.verify(adminToken, process.env.JWT_SECRET);

        if (decoded.role !== "admin" || !decoded.id) {
          return next(new Error("Unauthorized"));
        }

        const admin = await Admin.findById(decoded.id).select("_id");

        if (!admin) {
          return next(new Error("Unauthorized"));
        }

        socket.data.adminId = admin._id.toString();

        return next();
      }

      if (ticketAccessToken) {
        const ticket = await Ticket.findOne({
          accessTokenHash: hashAccessToken(ticketAccessToken),
        }).select("_id");

        if (!ticket) {
          return next(new Error("Unauthorized"));
        }

        socket.data.ticketId = ticket._id.toString();

        return next();
      }

      return next(new Error("Authentication required"));
    } catch {
      return next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    if (socket.data.ticketId) {
      socket.join(`ticket:${socket.data.ticketId}`);
    }

    socket.on("admin:join-queue", async (queueId, callback) => {
      try {
        if (!socket.data.adminId) {
          return callback?.({
            success: false,
            message: "Admin authentication required",
          });
        }

        const queue = await Queue.exists({
          _id: queueId,
          createdBy: socket.data.adminId,
        });

        if (!queue) {
          return callback?.({
            success: false,
            message: "Queue not found",
          });
        }

        socket.join(`queue:${queueId}`);

        callback?.({ success: true });
      } catch {
        callback?.({
          success: false,
          message: "Unable to join queue room",
        });
      }
    });

    socket.emit("socket:ready");
  });

  return io;
};

export const emitTicketEvent = (ticketId, event, payload) => {
  io?.to(`ticket:${ticketId}`).emit(event, payload);
};

export const emitQueueEvent = (queueId, event, payload) => {
  io?.to(`queue:${queueId}`).emit(event, payload);
};
