import { adminConfig, api } from "./client.js";

export const getActiveQueues = async () => {
  const { data } = await api.get("/queues");
  return data.queues || [];
};

export const getAdminQueues = async (token) => {
  const { data } = await api.get("/admin/queues", adminConfig(token));
  return data.queues || [];
};

export const getAdminQueue = async (token, queueId) => {
  const { data } = await api.get(
    `/admin/queues/${encodeURIComponent(queueId)}`,
    adminConfig(token),
  );
  return data.queue;
};

export const getAdminQueueTickets = async (token, queueId) => {
  const { data } = await api.get(
    `/admin/queues/${encodeURIComponent(queueId)}/tickets`,
    adminConfig(token),
  );
  return data.tickets || [];
};

export const createQueue = async (token, queue) => {
  const { data } = await api.post("/admin/queues", queue, adminConfig(token));
  return data.queue;
};

export const setQueueStatus = async (token, queueId, status) => {
  const { data } = await api.patch(
    `/admin/queues/${encodeURIComponent(queueId)}/status`,
    { status },
    adminConfig(token),
  );
  return data.queue;
};
