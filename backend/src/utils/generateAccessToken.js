import { createHash, randomBytes } from "node:crypto";

export const generateAccessToken = () => {
  return randomBytes(32).toString("hex");
};

export const hashAccessToken = (token) => {
  return createHash("sha256").update(token).digest("hex");
};
