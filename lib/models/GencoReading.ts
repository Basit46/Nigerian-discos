import mongoose from "mongoose";

const gencoReadingSchema = new mongoose.Schema(
  {
    genco: {
      type: String,
      required: true,
      trim: true,
    },
    loadMw: {
      type: Number,
      required: true,
    },
    version: {
      type: Number,
      required: true,
      default: 1,
    },
    fetchedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  },
);

gencoReadingSchema.index({ genco: 1, fetchedAt: -1 });
gencoReadingSchema.index({ fetchedAt: -1 });

const GencoReading =
  mongoose.models.GencoReading ||
  mongoose.model("GencoReading", gencoReadingSchema);

export default GencoReading;
