import mongoose from "mongoose";

const ticketSchema = new mongoose.Schema(
  {
    queueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Queue",
      required: true,
    },

    customerName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    customerPhone: {
      type: String,
      trim: true,
      default: null,
    },

    tokenNumber: {
      type: Number,
      required: true,
      min: 1,
    },

    // Store the hash, never the original access token.
    accessTokenHash: {
      type: String,
      required: true,
      select: false,
    },

    status: {
      type: String,
      enum: ["waiting", "called", "completed", "skipped", "cancelled"],
      default: "waiting",
    },

    calledAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// Every queue must have unique token numbers.
ticketSchema.index({ queueId: 1, tokenNumber: 1 }, { unique: true });

// Efficient queue position and waiting-list queries.
ticketSchema.index({
  queueId: 1,
  status: 1,
  createdAt: 1,
});

const Ticket = mongoose.model("Ticket", ticketSchema);

export default Ticket;
