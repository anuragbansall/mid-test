import express from "express";
import {
  authMiddleware,
  teacherMiddleware,
} from "../middleware/auth.middleware.js";
import {
  addStudentToClass,
  createClass,
  getClassById,
  getMyAttendance,
} from "../controllers/class.controller.js";

const classRouter = express.Router();

classRouter.post("/", authMiddleware, teacherMiddleware, createClass);

classRouter.post(
  "/:id/add-student",
  authMiddleware,
  teacherMiddleware,
  addStudentToClass
);

classRouter.get("/:id", authMiddleware, teacherMiddleware, getClassById);

classRouter.get("/:id/my-attendance", authMiddleware, getMyAttendance);

export default classRouter;
