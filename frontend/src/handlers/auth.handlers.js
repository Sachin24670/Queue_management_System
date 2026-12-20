import { api } from "./client.js";

export const loginAdmin = async (credentials) => {
  const { data } = await api.post("/admin/auth/login", credentials);
  return data;
};

export const registerAdmin = async (admin) => {
  const { data } = await api.post("/admin/auth/register", admin);
  return data;
};
