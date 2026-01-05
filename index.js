import express from "express";
import dotenv from "dotenv";
import authRouter from "./routes/auth.routes.js";
import connectDb from "./config/connectDb.js";
import {
  authMiddleware,
  teacherMiddleware,
} from "./middleware/auth.middleware.js";
import classRouter from "./routes/class.routes.js";
import userModel from "./models/user.model.js";

dotenv.config();

connectDb();

const app = express();

// const activeSession = {
//   classId: "c101", // current active class
//   startedAt: "2025-03-11T10:00:00.000Z", // ISO string
//   attendance: {
//     s100: "present",
//     s101: "absent",
//     // studentId: status
//   },
// };

const activeSession = {
  classId: null,
  startedAt: null,
  attendance: {},
};

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/auth", authRouter);
app.use("/class", classRouter);

app.get("/students", async (req, res) => {
  const allStudents = await userModel.find({ role: "student" });

  res.status(200).json({ success: true, data: allStudents });
});

app.post("/attendance/start", authMiddleware, teacherMiddleware, (req, res) => {
  const { classId } = req.body;

  if (activeSession.classId) {
    return res
      .status(400)
      .json({ message: "An attendance session is already active" });
  }

  activeSession.classId = classId;
  activeSession.startedAt = new Date().toISOString();
  activeSession.attendance = {};

  res
    .status(200)
    .json({ message: "Attendance session started", activeSession });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
