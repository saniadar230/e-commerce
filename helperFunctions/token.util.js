import jwt from "jsonwebtoken";
import crypto from "node:crypto";

export const generateRefreshToken = () => {
  return crypto.randomBytes(32).toString("hex");
};

// for db have to store in the form of hash not raw token
export const hashRefreshToken = (token) => {
  return crypto.createHash("sha256").update(token).digest("hex");
};

export const generateAccessToken = (customerId) => {
  return jwt.sign(
    // sub == subject - identity that token represent
    { sub: customerId },
    process.env.JWT_ACCESS_SECRET,
    {
      algorithm: "HS256",
      expiresIn: process.env.JWT_ACCESS_TIME,
    }
  );
};

export const verifyAccessToken = (token) => {
  const decoded = jwt.decode(token);

  console.log({
    iat: new Date(decoded.iat * 1000),
    exp: new Date(decoded.exp * 1000),
    now: new Date(),
  });
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET, {
    algorithms: ["HS256"],
  });
};
