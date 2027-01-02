import { Schema, model, models } from "mongoose";

// Historical moderation reports still point to ObjectIds in this collection.
// New campsites use camping_sites, leaving those records untouched.
const legacySchema = new Schema(
  { name: String, location: String, slug: String, status: String },
  { collection: "places", autoIndex: false },
);
export default models.Place || model("Place", legacySchema);
