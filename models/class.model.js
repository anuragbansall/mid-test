import mongoose from "mongoose";

const classSchema = new mongoose.Schema({
  className: String,
  teacherId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },
  studentIds: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: [],
    },
  ],
});

export default mongoose.model("Class", classSchema);
