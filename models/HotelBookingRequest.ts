import { Model, Schema, model, models } from "mongoose";

const HotelBookingRequestSchema = new Schema({
  reference: { type: String, required: true, unique: true, index: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
  hotelId: { type: String, required: true },
  hotelName: { type: String, required: true },
  checkin: { type: String, required: true },
  checkout: { type: String, required: true },
  adults: { type: Number, required: true, min: 1, max: 8 },
  rooms: { type: Number, required: true, min: 1, max: 8, default: 1 },
  firstName: { type: String, required: true, trim: true, maxlength: 80 },
  lastName: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, lowercase: true, trim: true },
  phone: { type: String, required: true, trim: true, maxlength: 30 },
  customerNote: { type: String, default: "", maxlength: 1000 },
  quotedPrice: { type: Number, default: null },
  currency: { type: String, default: "MAD" },
  status: { type: String, enum: ["NEW", "CONTACTED", "CONFIRMED", "UNAVAILABLE", "CANCELLED"], default: "NEW", index: true },
  adminNote: { type: String, default: "", maxlength: 2000 },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

HotelBookingRequestSchema.index({ status: 1, createdAt: -1 });
const HotelBookingRequest = (models.HotelBookingRequest as Model<any>) || model("HotelBookingRequest", HotelBookingRequestSchema);
export default HotelBookingRequest;
