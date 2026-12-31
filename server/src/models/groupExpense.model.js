import mongoose from "mongoose";

const { Schema, model } = mongoose;

const groupExpenseSchema = new Schema(
  {
    group: { type: Schema.Types.ObjectId, ref: "Group", required: true, index: true },
    // "settlement" = a repayment between two members; it moves the ledger but isn't group spending
    kind: { type: String, enum: ["expense", "settlement"], default: "expense" },
    paidBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    description: { type: String, required: true, trim: true, maxlength: 200 },
    amount: { type: Number, required: true, min: 0.01 },
    currency: { type: String, enum: ["USD", "INR", "EUR"], default: "USD" },
    splitType: { type: String, enum: ["equal", "percentage", "settlement"], required: true },
    splits: [
      {
        _id: false,
        user: { type: Schema.Types.ObjectId, ref: "User", required: true },
        amount: { type: Number, required: true, min: 0 },
        percent: Number,
      },
    ],
    date: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
groupExpenseSchema.index({ group: 1, date: -1 });

export default model("GroupExpense", groupExpenseSchema);
