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
      maxlength: 20,
    },

    tokenNumber: {
      type: Number,
      required: true,
      min: 1,
    },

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

    notifiedAtFiveAhead: {
      type: Boolean,
      default: false,
    },

    notifiedAtTwoAhead: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

ticketSchema.index({ queueId: 1, tokenNumber: 1 }, { unique: true });

ticketSchema.index({
  queueId: 1,
  status: 1,
  tokenNumber: 1,
});

ticketSchema.index({ accessTokenHash: 1 }, { unique: true });

const Ticket = mongoose.model("Ticket", ticketSchema);

export default Ticket;
