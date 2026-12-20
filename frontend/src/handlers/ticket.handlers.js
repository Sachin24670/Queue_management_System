import { adminConfig, api } from "./client.js";

export const joinQueue = async (queueId, customer) => {
  const { data } = await api.post(
    `/tickets/queues/${encodeURIComponent(queueId)}/join`,
    customer,
  );
  return data;
};

export const getTicket = async (accessToken) => {
  const { data } = await api.get(
    `/tickets/track/${encodeURIComponent(accessToken)}`,
  );
  return data.ticket;
};

export const cancelTicket = async (accessToken) => {
  const { data } = await api.delete(
    `/tickets/track/${encodeURIComponent(accessToken)}`,
  );
  return data;
};

export const callNextTicket = async (token, queueId) => {
  const { data } = await api.post(
    `/admin/queues/${encodeURIComponent(queueId)}/call-next`,
    {},
    adminConfig(token),
  );
  return data.ticket;
};

export const completeTicket = async (token, queueId, ticketId) => {
  const { data } = await api.patch(
    `/admin/queues/${encodeURIComponent(queueId)}/tickets/${encodeURIComponent(
      ticketId,
    )}/complete`,
    {},
    adminConfig(token),
  );
  return data.ticket;
};

export const skipTicket = async (token, queueId, ticketId) => {
  const { data } = await api.patch(
    `/admin/queues/${encodeURIComponent(queueId)}/tickets/${encodeURIComponent(
      ticketId,
    )}/skip`,
    {},
    adminConfig(token),
  );
  return data.ticket;
};
