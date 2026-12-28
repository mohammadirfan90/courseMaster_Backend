// middleware to authenticate JWT tokens

const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Resolves the token to a live user, or null when the token is invalid,
// or its owner has been deleted or banned. The role comes from the database
// so that role changes apply immediately instead of when the token expires.
const resolveUser = async (header) => {
  const token = header.startsWith("Bearer ") ? header.slice(7) : header;

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return null;
  }

  const user = await User.findById(decoded.id).select("role isBanned");
  if (!user || user.isBanned) return null;
  return { id: String(user._id), role: user.role };
};

const authMiddleware = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header) {
    return res.status(401).json({ message: "Not authorized" });
  }

  const user = await resolveUser(header);
  if (!user) {
    return res.status(401).json({ message: "Invalid or expired session" });
  }

  req.user = user;
  next();
};

// For public routes whose response depends on who is asking
const optionalAuth = async (req, res, next) => {
  const header = req.headers.authorization;
  if (header) req.user = (await resolveUser(header)) || undefined;
  next();
};

module.exports = authMiddleware;
module.exports.optionalAuth = optionalAuth;
