import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  CircleHelp,
  Clock3,
  LoaderCircle,
  LogOut,
  Plus,
  Radio,
  RefreshCw,
  ShieldCheck,
  SkipForward,
  Store,
  Ticket,
  Users,
  X,
} from "lucide-react";
import { io } from "socket.io-client";
import toast from "react-hot-toast";
import axios from "axios";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";
const SOCKET_URL = API_URL.replace(/\/api\/v1\/?$/, "");
const api = axios.create({ baseURL: API_URL });

const getErrorMessage = (error) =>
  error.response?.data?.message || "Something went wrong. Please try again.";

function AdminPortal({ onAuthChange }) {
  const [token, setToken] = useState(
    () => sessionStorage.getItem("queueless_admin_token") || "",
  );
  const [authMode, setAuthMode] = useState("login");
  const [authValues, setAuthValues] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [authLoading, setAuthLoading] = useState(false);
  const [queues, setQueues] = useState([]);
  const [queuesLoading, setQueuesLoading] = useState(Boolean(token));
  const [selectedQueueId, setSelectedQueueId] = useState("");
  const [queueDetails, setQueueDetails] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [queueName, setQueueName] = useState("");
  const [queueDescription, setQueueDescription] = useState("");
  const [ticketFilter, setTicketFilter] = useState("active");

  const headers = useMemo(
    () => ({ Authorization: `Bearer ${token}` }),
    [token],
  );
  const activeQueue = useMemo(
    () => queues.find((queue) => queue._id === selectedQueueId) || null,
    [queues, selectedQueueId],
  );
  const visibleTickets = useMemo(() => {
    if (ticketFilter === "active") {
      return tickets.filter((ticket) =>
        ["waiting", "called"].includes(ticket.status),
      );
    }
    return tickets;
  }, [ticketFilter, tickets]);
  const waitingCount = tickets.filter(
    (ticket) => ticket.status === "waiting",
  ).length;
  const activeQueueCount = queues.filter(
    (queue) => queue.status === "active",
  ).length;

  const handleRequestError = useCallback(
    (error) => {
      if (error.response?.status === 401) {
        sessionStorage.removeItem("queueless_admin_token");
        setToken("");
        setQueues([]);
        setSelectedQueueId("");
        setQueueDetails(null);
        setTickets([]);
        onAuthChange(false);
        toast.error("Your session expired. Please sign in again.");
        return;
      }

      toast.error(getErrorMessage(error));
    },
    [onAuthChange],
  );

  const refreshQueueList = useCallback(async () => {
    const { data } = await api.get("/admin/queues", { headers });
    const nextQueues = data.queues || [];
    setQueues(nextQueues);
    setSelectedQueueId((current) => {
      if (nextQueues.some((queue) => queue._id === current)) return current;
      return nextQueues[0]?._id || "";
    });
    return nextQueues;
  }, [headers]);

  const refreshQueueDetails = useCallback(async () => {
    if (!selectedQueueId) return;

    setDetailsLoading(true);
    try {
      const [queueResponse, ticketsResponse] = await Promise.all([
        api.get(`/admin/queues/${selectedQueueId}`, { headers }),
        api.get(`/admin/queues/${selectedQueueId}/tickets`, { headers }),
      ]);
      setQueueDetails(queueResponse.data.queue);
      setTickets(ticketsResponse.data.tickets || []);
    } catch (error) {
      handleRequestError(error);
    } finally {
      setDetailsLoading(false);
    }
  }, [handleRequestError, headers, selectedQueueId]);

  useEffect(() => {
    if (!token) return undefined;

    let active = true;
    api
      .get("/admin/queues", {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then(({ data }) => {
        if (!active) return;
        const nextQueues = data.queues || [];
        setQueues(nextQueues);
        setSelectedQueueId((current) => {
          if (nextQueues.some((queue) => queue._id === current)) return current;
          return nextQueues[0]?._id || "";
        });
      })
      .catch((error) => {
        if (active) handleRequestError(error);
      })
      .finally(() => {
        if (active) setQueuesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [handleRequestError, token]);

  useEffect(() => {
    if (!token || !selectedQueueId) return undefined;

    let active = true;
    Promise.all([
      api.get(`/admin/queues/${selectedQueueId}`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
      api.get(`/admin/queues/${selectedQueueId}/tickets`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
    ])
      .then(([queueResponse, ticketsResponse]) => {
        if (!active) return;
        setQueueDetails(queueResponse.data.queue);
        setTickets(ticketsResponse.data.tickets || []);
      })
      .catch((error) => {
        if (active) handleRequestError(error);
      })
      .finally(() => {
        if (active) setDetailsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [handleRequestError, selectedQueueId, token]);

  useEffect(() => {
    if (!token || !selectedQueueId) return undefined;

    const socket = io(SOCKET_URL, {
      auth: { adminToken: token },
      transports: ["websocket", "polling"],
    });
    socket.on("connect", () => {
      socket.emit("admin:join-queue", selectedQueueId, (response) => {
        if (!response?.success) {
          toast.error(response?.message || "Couldn’t subscribe to queue updates.");
        }
      });
    });
    socket.on("queue:updated", () => refreshQueueDetails());
    socket.on("connect_error", (error) => {
      if (error.message === "Unauthorized") {
        handleRequestError({ response: { status: 401 } });
      }
    });

    return () => socket.disconnect();
  }, [handleRequestError, refreshQueueDetails, selectedQueueId, token]);

  const handleAuthSubmit = async (event) => {
    event.preventDefault();
    setAuthLoading(true);
    const endpoint =
      authMode === "register" ? "/admin/auth/register" : "/admin/auth/login";
    const payload =
      authMode === "register"
        ? authValues
        : { email: authValues.email, password: authValues.password };

    try {
      const { data } = await api.post(endpoint, payload);
      sessionStorage.setItem("queueless_admin_token", data.token);
      setToken(data.token);
      onAuthChange(true);
      toast.success(
        authMode === "register" ? "Your admin account is ready." : "Welcome back.",
      );
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("queueless_admin_token");
    setToken("");
    setQueues([]);
    setSelectedQueueId("");
    setQueueDetails(null);
    setTickets([]);
    onAuthChange(false);
    toast.success("You’ve been signed out.");
  };

  const handleCreateQueue = async (event) => {
    event.preventDefault();
    setActionLoading("create");

    try {
      const { data } = await api.post(
        "/admin/queues",
        {
          name: queueName.trim(),
          description: queueDescription.trim(),
        },
        { headers },
      );
      setQueueName("");
      setQueueDescription("");
      setCreateOpen(false);
      await refreshQueueList();
      setSelectedQueueId(data.queue._id);
      toast.success("Queue created.");
    } catch (error) {
      handleRequestError(error);
    } finally {
      setActionLoading("");
    }
  };

  const handleQueueStatus = async () => {
    if (!activeQueue) return;
    const status = activeQueue.status === "active" ? "inactive" : "active";
    setActionLoading("status");
    try {
      await api.patch(
        `/admin/queues/${activeQueue._id}/status`,
        { status },
        { headers },
      );
      await refreshQueueList();
      await refreshQueueDetails();
      toast.success(status === "active" ? "Queue opened." : "Queue paused.");
    } catch (error) {
      handleRequestError(error);
    } finally {
      setActionLoading("");
    }
  };

  const handleCallNext = async () => {
    if (!activeQueue) return;
    setActionLoading("call");
    try {
      await api.post(
        `/admin/queues/${activeQueue._id}/call-next`,
        {},
        { headers },
      );
      await refreshQueueDetails();
      toast.success("Next ticket called.");
    } catch (error) {
      handleRequestError(error);
    } finally {
      setActionLoading("");
    }
  };

  const handleTicketAction = async (ticket, action) => {
    if (!activeQueue) return;
    setActionLoading(`${action}-${ticket._id}`);
    const endpoint =
      action === "complete" ? "complete" : "skip";
    try {
      await api.patch(
        `/admin/queues/${activeQueue._id}/tickets/${ticket._id}/${endpoint}`,
        {},
        { headers },
      );
      await refreshQueueDetails();
      toast.success(
        action === "complete" ? "Ticket completed." : "Ticket skipped.",
      );
    } catch (error) {
      handleRequestError(error);
    } finally {
      setActionLoading("");
    }
  };

  if (!token) {
    return (
      <section className="admin-auth-wrap">
        <div className="admin-auth-card">
          <div className="admin-auth-symbol">
            <Store size={21} />
          </div>
          <div className="eyebrow section-eyebrow">BUSINESS PORTAL</div>
          <h1>{authMode === "login" ? "Welcome back" : "Create your account"}</h1>
          <p className="admin-auth-description">
            {authMode === "login"
              ? "Sign in to manage your queues and serve customers."
              : "Set up your admin account to create and manage queues."}
          </p>
          <form onSubmit={handleAuthSubmit}>
            {authMode === "register" && (
              <>
                <label className="form-label" htmlFor="admin-name">
                  Your name
                </label>
                <input
                  id="admin-name"
                  className="form-input"
                  autoComplete="name"
                  maxLength={60}
                  required
                  value={authValues.name}
                  onChange={(event) =>
                    setAuthValues((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  placeholder="Name"
                />
              </>
            )}
            <label className="form-label" htmlFor="admin-email">
              Email address
            </label>
            <input
              id="admin-email"
              className="form-input"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
              value={authValues.email}
              onChange={(event) =>
                setAuthValues((current) => ({
                  ...current,
                  email: event.target.value,
                }))
              }
              placeholder="you@business.com"
            />
            <label className="form-label" htmlFor="admin-password">
              Password
            </label>
            <input
              id="admin-password"
              className="form-input"
              type="password"
              autoComplete={
                authMode === "login" ? "current-password" : "new-password"
              }
              minLength={8}
              maxLength={128}
              required
              value={authValues.password}
              onChange={(event) =>
                setAuthValues((current) => ({
                  ...current,
                  password: event.target.value,
                }))
              }
              placeholder="At least 8 characters"
            />
            <button
              className="button button-primary modal-submit"
              type="submit"
              disabled={authLoading}
            >
              {authLoading ? (
                <>
                  <LoaderCircle className="spin" size={17} />
                  Please wait…
                </>
              ) : authMode === "login" ? (
                <>
                  Sign in <ArrowRight size={17} />
                </>
              ) : (
                <>
                  Create account <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>
          <button
            type="button"
            className="auth-switch"
            onClick={() =>
              setAuthMode((current) =>
                current === "login" ? "register" : "login",
              )
            }
          >
            {authMode === "login"
              ? "New to QueueLess? Create an account"
              : "Already have an account? Sign in"}
          </button>
          <div className="admin-secure-note">
            <ShieldCheck size={14} />
            Secure access for queue administrators
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="admin-page">
      <div className="admin-page-heading">
        <div>
          <div className="eyebrow section-eyebrow">BUSINESS PORTAL</div>
          <h1>Queue management</h1>
          <p>Keep your line moving and your customers in the loop.</p>
        </div>
        <div className="admin-heading-actions">
          <button
            type="button"
            className="admin-quiet-button"
            onClick={() => refreshQueueList().catch(handleRequestError)}
            aria-label="Refresh queues"
          >
            <RefreshCw size={15} />
            Refresh
          </button>
          <button
            type="button"
            className="admin-quiet-button"
            onClick={handleLogout}
          >
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </div>

      <div className="admin-metrics">
        <Metric icon={<Store size={17} />} label="Your queues">
          {queues.length}
        </Metric>
        <Metric icon={<Radio size={17} />} label="Open queues">
          {activeQueueCount}
        </Metric>
        <Metric icon={<Users size={17} />} label="Waiting here">
          {waitingCount}
        </Metric>
      </div>

      <div className="admin-workspace">
        <aside className="queue-sidebar">
          <div className="sidebar-heading">
            <span>Your queues</span>
            <button
              type="button"
              className="create-queue-icon"
              aria-label="Create queue"
              onClick={() => setCreateOpen(true)}
            >
              <Plus size={17} />
            </button>
          </div>
          {queuesLoading ? (
            <div className="sidebar-loading">
              <LoaderCircle className="spin" size={17} />
              Loading queues
            </div>
          ) : queues.length ? (
            <div className="queue-sidebar-list">
              {queues.map((queue) => (
                <button
                  type="button"
                  key={queue._id}
                  className={`sidebar-queue ${
                    selectedQueueId === queue._id ? "selected" : ""
                  }`}
                  onClick={() => setSelectedQueueId(queue._id)}
                >
                  <span className="sidebar-queue-icon">
                    <Ticket size={16} />
                  </span>
                  <span className="sidebar-queue-copy">
                    <strong>{queue.name}</strong>
                    <small>
                      <span className={`mini-status ${queue.status}`} />
                      {queue.status === "active" ? "Open" : "Paused"}
                    </small>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="sidebar-empty">
              <p>No queues yet. Create one to get started.</p>
              <button
                type="button"
                className="button button-primary sidebar-create-button"
                onClick={() => setCreateOpen(true)}
              >
                <Plus size={15} />
                Create a queue
              </button>
            </div>
          )}
          <div className="sidebar-help">
            <CircleHelp size={15} />
            <span>Customers can join open queues without an account.</span>
          </div>
        </aside>

        <div className="queue-work-area">
          {activeQueue ? (
            <>
              <div className="queue-work-heading">
                <div>
                  <div className="queue-title-line">
                    <h2>{activeQueue.name}</h2>
                    <span
                      className={`admin-status-pill ${
                        activeQueue.status === "active" ? "is-open" : "is-paused"
                      }`}
                    >
                      <span />
                      {activeQueue.status === "active" ? "Open" : "Paused"}
                    </span>
                  </div>
                  <p>{activeQueue.description || "No description added."}</p>
                </div>
                <button
                  type="button"
                  className={`button queue-status-button ${
                    activeQueue.status === "active"
                      ? "button-secondary"
                      : "button-primary"
                  }`}
                  onClick={handleQueueStatus}
                  disabled={actionLoading === "status"}
                >
                  {actionLoading === "status" ? (
                    <LoaderCircle className="spin" size={15} />
                  ) : activeQueue.status === "active" ? (
                    "Pause queue"
                  ) : (
                    "Open queue"
                  )}
                </button>
              </div>

              <div className="serving-card">
                <div className="serving-icon">
                  {queueDetails?.currentlyServing ? (
                    <Radio size={19} />
                  ) : (
                    <Clock3 size={19} />
                  )}
                </div>
                <div className="serving-info">
                  <span>
                    {queueDetails?.currentlyServing
                      ? "NOW SERVING"
                      : "READY FOR THE NEXT"}
                  </span>
                  <strong>
                    {queueDetails?.currentlyServing
                      ? `#${queueDetails.currentlyServing.tokenNumber} · ${queueDetails.currentlyServing.customerName}`
                      : "No ticket is being served"}
                  </strong>
                </div>
                <button
                  type="button"
                  className="button button-primary call-next-button"
                  onClick={handleCallNext}
                  disabled={
                    actionLoading === "call" ||
                    activeQueue.status !== "active" ||
                    Boolean(queueDetails?.currentlyServing)
                  }
                >
                  {actionLoading === "call" ? (
                    <LoaderCircle className="spin" size={15} />
                  ) : (
                    <>
                      Call next <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </div>

              <div className="ticket-list-heading">
                <div>
                  <h3>Tickets</h3>
                  <span>{tickets.length} total</span>
                </div>
                <div className="ticket-filter">
                  <button
                    type="button"
                    className={ticketFilter === "active" ? "active" : ""}
                    onClick={() => setTicketFilter("active")}
                  >
                    In line
                  </button>
                  <button
                    type="button"
                    className={ticketFilter === "all" ? "active" : ""}
                    onClick={() => setTicketFilter("all")}
                  >
                    All
                  </button>
                </div>
              </div>

              {detailsLoading ? (
                <div className="admin-list-loading">
                  <LoaderCircle className="spin" size={19} />
                  Updating tickets…
                </div>
              ) : visibleTickets.length ? (
                <div className="admin-ticket-list">
                  {visibleTickets.map((ticket) => (
                    <AdminTicketRow
                      key={ticket._id}
                      ticket={ticket}
                      loading={actionLoading}
                      onComplete={() => handleTicketAction(ticket, "complete")}
                      onSkip={() => handleTicketAction(ticket, "skip")}
                    />
                  ))}
                </div>
              ) : (
                <div className="admin-empty-tickets">
                  <div className="empty-icon">
                    <CheckCircle2 size={20} />
                  </div>
                  <strong>
                    {ticketFilter === "active"
                      ? "The line is clear"
                      : "No tickets yet"}
                  </strong>
                  <p>
                    {ticketFilter === "active"
                      ? "New customer tickets will appear here."
                      : "Tickets will stay here as queue history."}
                  </p>
                </div>
              )}
            </>
          ) : (
            <div className="admin-no-queue">
              <div className="empty-icon">
                <Store size={21} />
              </div>
              <h2>{queuesLoading ? "Loading your queues…" : "Create your first queue"}</h2>
              <p>
                Set up a queue and customers can join it remotely in seconds.
              </p>
              {!queuesLoading && (
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => setCreateOpen(true)}
                >
                  <Plus size={16} />
                  Create a queue
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {createOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCreateOpen(false);
          }}
        >
          <section
            className="join-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-queue-title"
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Close"
              onClick={() => setCreateOpen(false)}
            >
              <X size={19} />
            </button>
            <span className="modal-icon">
              <Store size={20} />
            </span>
            <div className="eyebrow section-eyebrow">NEW QUEUE</div>
            <h2 id="create-queue-title">Create a queue</h2>
            <p className="modal-description">
              Give customers a clear place to join your line.
            </p>
            <form onSubmit={handleCreateQueue}>
              <label className="form-label" htmlFor="queue-name">
                Queue name
              </label>
              <input
                id="queue-name"
                className="form-input"
                autoFocus
                maxLength={100}
                required
                value={queueName}
                onChange={(event) => setQueueName(event.target.value)}
                placeholder="e.g. Main counter"
              />
              <label className="form-label" htmlFor="queue-description">
                Short description <span>optional</span>
              </label>
              <input
                id="queue-description"
                className="form-input"
                maxLength={500}
                value={queueDescription}
                onChange={(event) => setQueueDescription(event.target.value)}
                placeholder="Let customers know what this queue is for"
              />
              <button
                type="submit"
                className="button button-primary modal-submit"
                disabled={actionLoading === "create"}
              >
                {actionLoading === "create" ? (
                  <>
                    <LoaderCircle className="spin" size={17} />
                    Creating…
                  </>
                ) : (
                  <>
                    Create queue <ArrowRight size={17} />
                  </>
                )}
              </button>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}

function Metric({ icon, label, children }) {
  return (
    <div className="admin-metric">
      <span className="metric-icon">{icon}</span>
      <span className="metric-label">{label}</span>
      <strong>{children}</strong>
    </div>
  );
}

function AdminTicketRow({ ticket, loading, onComplete, onSkip }) {
  const isActive = ["waiting", "called"].includes(ticket.status);
  const isCalled = ticket.status === "called";

  return (
    <article className={`admin-ticket-row ${isCalled ? "is-serving" : ""}`}>
      <div className="admin-ticket-number">
        <span>#{ticket.tokenNumber}</span>
      </div>
      <div className="admin-ticket-customer">
        <strong>{ticket.customerName}</strong>
        <span>
          {ticket.customerPhone || "No phone provided"}
          {ticket.createdAt && (
            <>
              <span className="ticket-meta-separator">·</span>
              {new Date(ticket.createdAt).toLocaleTimeString([], {
                hour: "numeric",
                minute: "2-digit",
              })}
            </>
          )}
        </span>
      </div>
      <span
        className={`admin-ticket-status status-${ticket.status}`}
        aria-label={`Ticket status: ${ticket.status}`}
      >
        <span />
        {ticket.status}
      </span>
      {isActive && (
        <div className="admin-ticket-actions">
          {isCalled && (
            <button
              type="button"
              className="row-action action-complete"
              onClick={onComplete}
              disabled={loading === `complete-${ticket._id}`}
              title="Mark completed"
            >
              {loading === `complete-${ticket._id}` ? (
                <LoaderCircle className="spin" size={15} />
              ) : (
                <Check size={16} />
              )}
              <span>Complete</span>
            </button>
          )}
          <button
            type="button"
            className="row-action action-skip"
            onClick={onSkip}
            disabled={loading === `skip-${ticket._id}`}
            title="Skip ticket"
          >
            {loading === `skip-${ticket._id}` ? (
              <LoaderCircle className="spin" size={15} />
            ) : (
              <SkipForward size={15} />
            )}
            <span>Skip</span>
          </button>
        </div>
      )}
    </article>
  );
}

export default AdminPortal;
