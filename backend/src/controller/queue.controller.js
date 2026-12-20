import mongoose from "mongoose";
import Queue from "../models/queue.model.js";
import Ticket from "../models/ticket.model.js";
import { emitQueueEvent } from "../socket/index.js";

export const createQueue = async (req, res) => {
  const { name, description } = req.body ?? {};

  if (typeof name !== "string" || name.trim().length < 2) {
    return res.status(400).json({
      success: false,
      message: "Queue name must contain at least 2 characters",
    });
  }

  if (description !== undefined && typeof description !== "string") {
    return res.status(400).json({
      success: false,
      message: "Description must be a string",
    });
  }

  const queue = await Queue.create({
    name: name.trim(),
    description: typeof description === "string" ? description.trim() : "",
    createdBy: req.admin._id,
  });

  res.status(201).json({
    success: true,
    message: "Queue created successfully",
    queue,
  });
};

export const getActiveQueues = async (req, res) => {
  const queues = await Queue.find({ status: "active" })
    .select("name description status createdAt")
    .sort({ createdAt: 1 });

  const waitingCounts = queues.length
    ? await Ticket.aggregate([
        {
          $match: {
            queueId: { $in: queues.map((queue) => queue._id) },
            status: "waiting",
          },
        },
        { $group: { _id: "$queueId", waitingCount: { $sum: 1 } } },
      ])
    : [];
  const countByQueueId = new Map(
    waitingCounts.map(({ _id, waitingCount }) => [
      _id.toString(),
      waitingCount,
    ]),
  );

  res.status(200).json({
    success: true,
    queues: queues.map((queue) => ({
      ...queue.toObject(),
      waitingCount: countByQueueId.get(queue._id.toString()) || 0,
    })),
  });
};

export const getAdminQueues = async (req, res) => {
  const queues = await Queue.find({
    createdBy: req.admin._id,
  }).sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: queues.length,
    queues,
  });
};

export const getQueueById = async (req, res) => {
  const { queueId } = req.params;

  if (!mongoose.isValidObjectId(queueId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid queue ID",
    });
  }

  const queue = await Queue.findOne({
    _id: queueId,
    createdBy: req.admin._id,
  });

  if (!queue) {
    return res.status(404).json({
      success: false,
      message: "Queue not found",
    });
  }

  const waitingCount = await Ticket.countDocuments({
    queueId,
    status: "waiting",
  });

  const currentlyServing = await Ticket.findOne({
    queueId,
    status: "called",
  })
    .sort({ calledAt: 1 })
    .select("tokenNumber customerName");

  res.status(200).json({
    success: true,
    queue: {
      ...queue.toObject(),
      waitingCount,
      currentlyServing,
    },
  });
};

export const updateQueue = async (req, res) => {
  const { queueId } = req.params;
  const { name, description } = req.body ?? {};

  if (!mongoose.isValidObjectId(queueId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid queue ID",
    });
  }

  const updates = {};

  if (name !== undefined) {
    if (typeof name !== "string" || name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: "Queue name must contain at least 2 characters",
      });
    }

    updates.name = name.trim();
  }

  if (description !== undefined) {
    if (typeof description !== "string") {
      return res.status(400).json({
        success: false,
        message: "Description must be a string",
      });
    }

    updates.description = description.trim();
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({
      success: false,
      message: "No valid fields provided for update",
    });
  }

  const queue = await Queue.findOneAndUpdate(
    {
      _id: queueId,
      createdBy: req.admin._id,
    },
    { $set: updates },
    { new: true, runValidators: true },
  );

  if (!queue) {
    return res.status(404).json({
      success: false,
      message: "Queue not found",
    });
  }

  emitQueueEvent(queue._id, "queue:updated", {
    name: queue.name,
    description: queue.description,
    status: queue.status,
  });

  res.status(200).json({
    success: true,
    message: "Queue updated successfully",
    queue,
  });
};

export const updateQueueStatus = async (req, res) => {
  const { queueId } = req.params;
  const { status } = req.body ?? {};

  if (!mongoose.isValidObjectId(queueId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid queue ID",
    });
  }

  if (!["active", "inactive"].includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Status must be active or inactive",
    });
  }

  const queue = await Queue.findOneAndUpdate(
    {
      _id: queueId,
      createdBy: req.admin._id,
    },
    { $set: { status } },
    { new: true, runValidators: true },
  );

  if (!queue) {
    return res.status(404).json({
      success: false,
      message: "Queue not found",
    });
  }

  emitQueueEvent(queue._id, "queue:updated", {
    name: queue.name,
    description: queue.description,
    status: queue.status,
  });

  res.status(200).json({
    success: true,
    message: `Queue ${status === "active" ? "activated" : "deactivated"} successfully`,
    queue,
  });
};
