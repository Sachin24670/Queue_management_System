import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  CircleHelp,
  Clock3,
  Copy,
  Download,
  LoaderCircle,
  LogOut,
  Plus,
  QrCode,
  Radio,
  RefreshCw,
  SkipForward,
  Store,
  Ticket,
  Users,
  X,
} from "lucide-react";
import { io } from "socket.io-client";
import { QRCodeSVG } from "qrcode.react";
import toast from "react-hot-toast";
import { Navigate, useNavigate } from "react-router-dom";
import {
  getErrorMessage,
  SOCKET_URL,
} from "../handlers/client.js";
import {
  createQueue as createQueueHandler,
  getAdminQueue,
  getAdminQueues,
  getAdminQueueTickets,
  setQueueStatus,
} from "../handlers/queue.handlers.js";
import {
  callNextTicket,
  completeTicket,
  skipTicket,
} from "../handlers/ticket.handlers.js";

function AdminDashboardPage() {
  const navigate = useNavigate();
  const [token, setToken] = useState(
    () => sessionStorage.getItem("queueless_admin_token") || "",
  );
  const [queues, setQueues] = useState([]);
  const [queuesLoading, setQueuesLoading] = useState(Boolean(token));
  const [selectedQueueId, setSelectedQueueId] = useState("");
  const [queueDetails, setQueueDetails] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [qrQueue, setQrQueue] = useState(null);
  const [queueName, setQueueName] = useState("");
  const [queueDescription, setQueueDescription] = useState("");
  const [ticketFilter, setTicketFilter] = useState("active");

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
  const queueJoinUrl = qrQueue
    ? new URL(
        `/join/${encodeURIComponent(qrQueue._id)}`,
        import.meta.env.VITE_PUBLIC_APP_URL || window.location.origin,
      ).toString()
    : "";

  const handleRequestError = useCallback(
    (error) => {
      if (error.response?.status === 401) {
        sessionStorage.removeItem("queueless_admin_token");
        setToken("");
        setQueues([]);
        setSelectedQueueId("");
        setQueueDetails(null);
        setTickets([]);
        navigate("/admin/login", { replace: true });
        toast.error("Your session expired. Please sign in again.");
        return;
      }

      toast.error(getErrorMessage(error));
    },
    [navigate],
  );

  const refreshQueueList = useCallback(async () => {
    const nextQueues = await getAdminQueues(token);
    setQueues(nextQueues);
    setSelectedQueueId((current) => {
      if (nextQueues.some((queue) => queue._id === current)) return current;
      return nextQueues[0]?._id || "";
    });
    return nextQueues;
  }, [token]);

  const refreshQueueDetails = useCallback(async () => {
    if (!selectedQueueId) return;

    setDetailsLoading(true);
    try {
      const [queue, nextTickets] = await Promise.all([
        getAdminQueue(token, selectedQueueId),
        getAdminQueueTickets(token, selectedQueueId),
      ]);
      setQueueDetails(queue);
      setTickets(nextTickets);
    } catch (error) {
      handleRequestError(error);
    } finally {
      setDetailsLoading(false);
    }
  }, [handleRequestError, selectedQueueId, token]);

  useEffect(() => {
    if (!token) return undefined;

    let active = true;
    getAdminQueues(token)
      .then((nextQueues) => {
        if (!active) return;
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
      getAdminQueue(token, selectedQueueId),
      getAdminQueueTickets(token, selectedQueueId),
    ])
      .then(([queue, nextTickets]) => {
        if (!active) return;
        setQueueDetails(queue);
        setTickets(nextTickets);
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

  const handleLogout = () => {
    sessionStorage.removeItem("queueless_admin_token");
    setToken("");
    setQueues([]);
    setSelectedQueueId("");
    setQueueDetails(null);
    setTickets([]);
    navigate("/admin/login", { replace: true });
    toast.success("You’ve been signed out.");
  };

  const handleCreateQueue = async (event) => {
    event.preventDefault();
    setActionLoading("create");

    try {
      const queue = await createQueueHandler(token, {
        name: queueName.trim(),
        description: queueDescription.trim(),
      });
      setQueueName("");
      setQueueDescription("");
      setCreateOpen(false);
      await refreshQueueList();
      setSelectedQueueId(queue._id);
      toast.success("Queue created.");
    } catch (error) {
      handleRequestError(error);
    } finally {
      setActionLoading("");
    }
  };

  const handleCopyQueueLink = async () => {
    try {
      await navigator.clipboard.writeText(queueJoinUrl);
      toast.success("Queue link copied.");
    } catch {
      toast.error("Couldn’t copy the link. You can select and copy it below.");
    }
  };

  const handleDownloadQueueQr = () => {
    const svg = document.getElementById("queue-qr-code");
    if (!(svg instanceof SVGSVGElement)) {
      toast.error("The QR code is not ready yet.");
      return;
    }

    const standaloneSvg = svg.cloneNode(true);
    standaloneSvg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const blob = new Blob(
      [new XMLSerializer().serializeToString(standaloneSvg)],
      { type: "image/svg+xml;charset=utf-8" },
    );
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const queueSlug =
      qrQueue.name
        .trim()
        .replace(/[^a-z0-9]+/gi, "-")
        .toLowerCase() || "queue";
    link.href = downloadUrl;
    link.download = `${queueSlug}-qr.svg`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  };

  const handleQueueStatus = async () => {
    if (!activeQueue) return;
    const status = activeQueue.status === "active" ? "inactive" : "active";
    setActionLoading("status");
    try {
      await setQueueStatus(token, activeQueue._id, status);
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
      await callNextTicket(token, activeQueue._id);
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
    try {
      if (action === "complete") {
        await completeTicket(token, activeQueue._id, ticket._id);
      } else {
        await skipTicket(token, activeQueue._id, ticket._id);
      }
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
    return <Navigate to="/admin/login" replace />;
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
                <div className="queue-work-actions">
                  <button
                    type="button"
                    className="button button-secondary queue-qr-button"
                    onClick={() => setQrQueue(activeQueue)}
                  >
                    <QrCode size={16} />
                    QR code
                  </button>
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
      {qrQueue && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setQrQueue(null);
          }}
        >
          <section
            className="join-modal queue-qr-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="queue-qr-title"
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Close"
              onClick={() => setQrQueue(null)}
            >
              <X size={19} />
            </button>
            <span className="modal-icon">
              <QrCode size={20} />
            </span>
            <div className="eyebrow section-eyebrow">SHARE YOUR QUEUE</div>
            <h2 id="queue-qr-title">{qrQueue.name}</h2>
            <p className="modal-description">
              Customers can scan this code to open the queue and reserve their
              place.
            </p>
            <div className="queue-qr-frame">
              <QRCodeSVG
                id="queue-qr-code"
                value={queueJoinUrl}
                size={224}
                level="H"
                title={`Scan to join ${qrQueue.name}`}
              />
            </div>
            <label className="form-label" htmlFor="queue-join-link">
              Customer link
            </label>
            <input
              id="queue-join-link"
              className="form-input queue-join-link"
              readOnly
              value={queueJoinUrl}
              onFocus={(event) => event.target.select()}
            />
            <div className="queue-qr-actions">
              <button
                type="button"
                className="button button-secondary"
                onClick={handleCopyQueueLink}
              >
                <Copy size={15} />
                Copy link
              </button>
              <button
                type="button"
                className="button button-primary"
                onClick={handleDownloadQueueQr}
              >
                <Download size={15} />
                Download QR
              </button>
            </div>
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

export default AdminDashboardPage;
