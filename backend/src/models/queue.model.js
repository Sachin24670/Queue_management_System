import mongoose from "mongoose";

const queueSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },

    lastTokenNumber: {
      type: Number,
      default: 0,
      min: 0,
    },

    currentlyServingTicket: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ticket",
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

queueSchema.index({ createdBy: 1, createdAt: -1 });
queueSchema.index({ status: 1 });

const Queue = mongoose.model("Queue", queueSchema);

export default Queue;
