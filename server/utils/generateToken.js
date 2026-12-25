import jwt from "jsonwebtoken";

const generateToken = (user) => {

  // Check JWT Secret
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing in environment variables.");
  }

  // Check User ID
  if (!user || !user._id) {
    throw new Error("Valid user is required to generate token.");
  }

  // Generate JWT Token
  const token = jwt.sign(
    {
      id: user._id.toString(),
      role: user.role
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "7d",
      algorithm: "HS256"
    }
  );

  return token;
};

export default generateToken;