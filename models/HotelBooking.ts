import { InferSchemaType, Model, Schema, model, models } from "mongoose";

const HotelBookingSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  clientReference: { type: String, required: true, unique: true, index: true },
  prebookId: { type: String, required: true },
  transactionId: { type: String, required: true },
  paymentSecretKey: { type: String, required: true },
  offerId: { type: String, required: true },
  bookingId: { type: String, default: null, index: true },
  hotelId: { type: String, required: true },
  hotelName: { type: String, default: "" },
  checkin: { type: String, required: true },
  checkout: { type: String, required: true },
  currency: { type: String, required: true, default: "MAD" },
  totalAmount: { type: Number, default: null },
  status: { type: String, enum: ["PREBOOKED", "PAYMENT_PENDING", "CONFIRMED", "CANCELLED", "CANCELLED_WITH_CHARGES", "UNKNOWN", "FAILED"], default: "PREBOOKED", index: true },
  holderEmail: { type: String, required: true, lowercase: true, trim: true },
  guestSummary: { type: Schema.Types.Mixed, default: null },
  cancellationPolicy: { type: Schema.Types.Mixed, default: null },
  providerResponse: { type: Schema.Types.Mixed, default: null },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

HotelBookingSchema.index({ userId: 1, createdAt: -1 });
HotelBookingSchema.index({ status: 1, createdAt: -1 });

export type HotelBookingDocument = InferSchemaType<typeof HotelBookingSchema>;
const HotelBooking = (models.HotelBooking as Model<HotelBookingDocument>) || model("HotelBooking", HotelBookingSchema);
export default HotelBooking;
