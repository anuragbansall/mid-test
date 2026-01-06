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
import { WebSocketServer } from "ws";
import http from "http";
import jwt from "jsonwebtoken";
import classModel from "./models/class.model.js";
import attendanceModel from "./models/attendance.model.js";

dotenv.config();

connectDb();

const app = express();
const server = http.createServer(app);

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

const wss = new WebSocketServer({ server });

wss.on("connection", async (ws, req) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const token = url.searchParams.get("token");

    if (!token) {
      ws.close(1008, "Token missing");
      return;
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    ws.user = {
      userId: decoded.userId,
      role: decoded.role,
    };

    ws.on("message", async (data) => {
      const message = JSON.parse(data.toString());

      const user = ws.user;

      switch (message.event) {
        case "ATTENDANCE_MARKED":
          if (!user.role || user.role !== "teacher") {
            ws.close(1008, "Only teachers can mark attendance");
            return;
          }

          if (!activeSession.classId) {
            ws.send(
              JSON.stringify({
                event: "ERROR",
                message: "No active attendance session",
              })
            );
            return;
          }

          activeSession.attendance[message.data.studentId] =
            message.data.status;

          wss.clients.forEach((client) => {
            if (client.readyState === client.OPEN) {
              client.send(
                JSON.stringify({
                  event: "ATTENDANCE_UPDATED",
                  data: {
                    studentId: message.data.studentId,
                    status: message.data.status,
                    attendance: activeSession.attendance,
                  },
                })
              );
            }
          });

          console.log(activeSession);

          break;

        case "TODAY_SUMMARY":
          if (!user.role || user.role !== "teacher") {
            ws.close(1008, "Only teachers can mark attendance");
            return;
          }

          if (!activeSession.classId) {
            ws.send(
              JSON.stringify({
                event: "ERROR",
                message: "No active attendance session",
              })
            );
            return;
          }

          wss.clients.forEach((client) => {
            if (client.readyState === client.OPEN) {
              client.send(
                JSON.stringify({
                  event: "TODAY_SUMMARY",
                  data: {
                    present: Object.values(activeSession.attendance).filter(
                      (status) => status === "present"
                    ).length,
                    absent: Object.values(activeSession.attendance).filter(
                      (status) => status === "absent"
                    ).length,
                    total: Object.keys(activeSession.attendance).length,
                  },
                })
              );
            }
          });

          break;

        case "MY_ATTENDANCE":
          if (!user.role || user.role !== "student") {
            ws.close(1008, "Only students can view their attendance");
            return;
          }

          const isPresent = activeSession.attendance[user.userId] === "present";

          console.log(user);

          console.log(activeSession.attendance[user.userId]);

          ws.send(
            JSON.stringify({
              event: "MY_ATTENDANCE",
              data: {
                status: isPresent ? "present" : "absent",
              },
            })
          );

          break;

        case "DONE":
          if (!user.role || user.role !== "teacher") {
            ws.close(1008, "Only teachers can mark attendance");
            return;
          }

          if (!activeSession.classId) {
            ws.send(
              JSON.stringify({
                event: "ERROR",
                message: "No active attendance session",
              })
            );
            return;
          }

          const classDoc = await classModel
            .findById(activeSession.classId)
            .populate("studentIds");

          const finalAttendance = {};

          classDoc.studentIds.forEach((student) => {
            finalAttendance[student._id] =
              activeSession.attendance[student._id] || "absent";
          });

          await attendanceModel.deleteMany({ classId: activeSession.classId });

          const attendanceDocs = Object.entries(finalAttendance).map(
            ([studentId, status]) => ({
              classId: activeSession.classId,
              studentId,
              status,
            })
          );

          await attendanceModel.insertMany(attendanceDocs);

          const values = Object.values(finalAttendance);
          const summary = {
            present: values.filter((v) => v === "present").length,
            absent: values.filter((v) => v === "absent").length,
            total: values.length,
          };

          activeSession.classId = null;
          activeSession.startedAt = null;
          activeSession.attendance = {};

          wss.clients.forEach((client) => {
            if (client.readyState === client.OPEN) {
              client.send(
                JSON.stringify({
                  event: "DONE",
                  data: {
                    summary,
                    attendance: finalAttendance,
                  },
                })
              );
            }
          });

          break;
      }
    });

    ws.on("close", () => {
      console.log("WebSocket client disconnected");
    });

    ws.on("error", console.error);
  } catch (err) {
    console.error("WebSocket connection error:", err);
    ws.close(1008, "Authentication error");
  }
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
