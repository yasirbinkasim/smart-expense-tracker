import mongoose from "mongoose";

const { Schema, model } = mongoose;

const sessionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    family: { type: String, required: true, index: true }, // rotation chain id
    userAgent: { type: String, default: "Unknown device" },
    ip: { type: String, default: null },
    revoked: { type: Boolean, default: false },
    lastUsedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true, index: { expires: 0 } }, // TTL cleanup
  },
  { timestamps: true }
);

export default model("Session", sessionSchema);
