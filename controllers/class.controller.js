import classModel from "../models/class.model.js";

export const createClass = async (req, res) => {
  console.log("Received request to create class:", req.body);

  const { userId, role } = req.user;
  const { name } = req.body;

  try {
    const newClass = new classModel({
      className: name,
      teacherId: userId,
      studentIds: [],
    });

    const savedClass = await newClass.save();

    res
      .status(201)
      .json({ message: "Class created successfully", data: savedClass });
  } catch (error) {
    console.error("Error creating class:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const addStudentToClass = async (req, res) => {
  const { id: classId } = req.params;
  const { studentId } = req.body;

  try {
    const classData = await classModel.findById(classId);

    if (!classData) {
      return res.status(404).json({ message: "Class not found" });
    }

    if (classData.studentIds.includes(studentId)) {
      return res
        .status(400)
        .json({ message: "Student is already enrolled in the class" });
    }

    classData.studentIds.push(studentId);
    await classData.save();

    res.status(200).json({
      message: "Student added to class successfully",
      data: classData,
    });
  } catch (error) {}
};

export const getClassById = async (req, res) => {
  const { id: classId } = req.params;

  try {
    const classData = await classModel.findById(classId);

    if (!classData) {
      return res.status(404).json({ message: "Class not found" });
    }
    res.status(200).json({
      message: "Class retrieved successfully",
      data: classData,
    });
  } catch (error) {
    console.error("Error retrieving class:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getMyAttendance = async (req, res) => {
  const { id: classId } = req.params;
  const { userId } = req.user;

  try {
    const classData = await classModel.findById(classId);

    if (!classData) {
      return res.status(404).json({ message: "Class not found" });
    }

    const isEnrolled = classData.studentIds.includes(userId);

    if (!isEnrolled) {
      return res
        .status(403)
        .json({ message: "You are not enrolled in this class" });
    }

    res.status(200).json({
      message: "Attendance retrieved successfully",
      data: { attended: true },
    });
  } catch (error) {
    console.error("Error retrieving attendance:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
