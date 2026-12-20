import axios from "axios";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

export const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  API_URL.replace(/\/api\/v1\/?$/, "");

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

export const adminConfig = (token) => ({
  headers: { Authorization: `Bearer ${token}` },
});

export const getErrorMessage = (error) =>
  error.response?.data?.message || "Something went wrong. Please try again.";
