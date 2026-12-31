import mongoose from "mongoose";

const { Schema, model } = mongoose;

const transactionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: ["income", "expense"], required: true },
    amount: { type: Number, required: [true, "Amount is required"], min: [0.01, "Amount must be at least 0.01"] },
    currency: { type: String, enum: ["USD", "INR", "EUR"], default: "USD" },
    category: { type: String, trim: true, maxlength: 40, default: "Other" },
    merchant: { type: String, trim: true, maxlength: 120, default: null },
    description: { type: String, trim: true, maxlength: 500, default: null },
    date: { type: Date, required: true, default: Date.now },
    // Optional link to a group, for expenses that relate to a shared bill
    group: { type: Schema.Types.ObjectId, ref: "Group", default: null },
    receiptUrl: { type: String, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

transactionSchema.index({ user: 1, date: -1 });
transactionSchema.index({ user: 1, type: 1, date: -1 });
transactionSchema.index({ user: 1, category: 1, date: -1 });
transactionSchema.index({ user: 1, group: 1 });

export default model("Transaction", transactionSchema);
