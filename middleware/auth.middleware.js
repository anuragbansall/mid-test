import jwt from "jsonwebtoken";

export const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res
      .status(401)
      .json({ success: false, error: "Unauthorized access" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    console.error("Token verification error:", error);
    return res
      .status(401)
      .json({ success: false, error: "Invalid or expired token" });
  }
};

export const teacherMiddleware = (req, res, next) => {
  if (req.user && req.user.role === "teacher") {
    next();
  } else {
    return res
      .status(403)
      .json({ success: false, error: "Forbidden: Access is denied" });
  }
};
