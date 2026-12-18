import { InferSchemaType, Model, Schema, model, models } from "mongoose";

const MobileSessionSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  tokenHash: { type: String, required: true, unique: true, select: false },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
  deviceName: { type: String, default: "", trim: true, maxlength: 100 },
  userAgent: { type: String, default: "", trim: true, maxlength: 240 }
}, { timestamps: true });

MobileSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
MobileSessionSchema.index({ user: 1, revokedAt: 1, expiresAt: 1 });

export type MobileSessionDocument = InferSchemaType<typeof MobileSessionSchema> & { _id: string };
const MobileSession = (models.MobileSession as Model<MobileSessionDocument>) || model("MobileSession", MobileSessionSchema);
export default MobileSession;
