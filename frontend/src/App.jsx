import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { io } from "socket.io-client";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
  X,
} from "lucide-react";
import toast, { Toaster } from "react-hot-toast";
import AdminPortal from "./AdminPortal.jsx";

import "./App.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";
const SOCKET_URL = API_URL.replace(/\/api\/v1\/?$/, "");
const api = axios.create({ baseURL: API_URL });

const getErrorMessage = (error) =>
  error.response?.data?.message || "Something went wrong. Please try again.";

const formatStatus = (status) =>
  status ? status.charAt(0).toUpperCase() + status.slice(1) : "Waiting";

function App() {
  const [adminMode, setAdminMode] = useState(false);
  const [adminSignedIn, setAdminSignedIn] = useState(() =>
    Boolean(sessionStorage.getItem("queueless_admin_token")),
  );
  const [queues, setQueues] = useState([]);
  const [queuesLoading, setQueuesLoading] = useState(true);
  const [queuesError, setQueuesError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedQueue, setSelectedQueue] = useState(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [joining, setJoining] = useState(false);
  const [ticketAccessToken, setTicketAccessToken] = useState(() => {
    return new URLSearchParams(window.location.search).get("ticket") || "";
  });
  const [ticket, setTicket] = useState(null);
  const [ticketLoading, setTicketLoading] = useState(() => {
    return Boolean(new URLSearchParams(window.location.search).get("ticket"));
  });
  const [cancelling, setCancelling] = useState(false);

  const visibleQueues = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return queues;

    return queues.filter((queue) =>
      `${queue.name} ${queue.description}`.toLowerCase().includes(query),
    );
  }, [queues, search]);

  const loadQueues = useCallback(async () => {
    setQueuesLoading(true);
    setQueuesError("");
    try {
      const { data } = await api.get("/queues");
      setQueues(data.queues || []);
    } catch (error) {
      setQueuesError(getErrorMessage(error));
    } finally {
      setQueuesLoading(false);
    }
  }, []);

  const loadTicket = useCallback(async (accessToken) => {
    if (!accessToken) return;
    setTicketLoading(true);
    try {
      const { data } = await api.get(`/tickets/track/${accessToken}`);
      setTicket(data.ticket);
    } catch (error) {
      setTicket(null);
      toast.error(getErrorMessage(error));
    } finally {
      setTicketLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    api
      .get("/queues")
      .then(({ data }) => {
        if (active) setQueues(data.queues || []);
      })
      .catch((error) => {
        if (active) setQueuesError(getErrorMessage(error));
      })
      .finally(() => {
        if (active) setQueuesLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ticketAccessToken) return undefined;

    let active = true;
    api
      .get(`/tickets/track/${ticketAccessToken}`)
      .then(({ data }) => {
        if (active) setTicket(data.ticket);
      })
      .catch((error) => {
        if (active) {
          setTicket(null);
          toast.error(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) setTicketLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ticketAccessToken]);

  useEffect(() => {
    const handlePopState = () => {
      setTicketAccessToken(
        new URLSearchParams(window.location.search).get("ticket") || "",
      );
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (!ticketAccessToken) return undefined;

    const socket = io(SOCKET_URL, {
      auth: { ticketAccessToken },
      transports: ["websocket", "polling"],
    });

    socket.on("ticket:position", ({ peopleAhead, status }) => {
      setTicket((current) =>
        current ? { ...current, peopleAhead, status } : current,
      );
    });

    socket.on("ticket:threshold", ({ threshold }) => {
      toast.success(
        threshold === 2
          ? "You’re almost up — 2 or fewer people ahead."
          : "You’re getting closer — about 5 people ahead.",
      );
    });

    ["called", "completed", "skipped", "cancelled"].forEach((event) => {
      socket.on(`ticket:${event}`, () => {
        loadTicket(ticketAccessToken);
      });
    });

    return () => socket.disconnect();
  }, [loadTicket, ticketAccessToken]);

  const updateTicketUrl = (accessToken) => {
    const url = new URL(window.location.href);
    if (accessToken) url.searchParams.set("ticket", accessToken);
    else url.searchParams.delete("ticket");
    window.history.pushState({}, "", url);
    setTicketAccessToken(accessToken);
  };

  const joinSelectedQueue = async (event) => {
    event.preventDefault();
    if (!selectedQueue) return;

    setJoining(true);
    try {
      const { data } = await api.post(
        `/tickets/queues/${selectedQueue._id}/join`,
        {
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim() || undefined,
        },
      );
      setSelectedQueue(null);
      setCustomerName("");
      setCustomerPhone("");
      setTicket(data.ticket);
      updateTicketUrl(data.accessToken);
      await loadQueues();
      toast.success("You’re in the queue.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setJoining(false);
    }
  };

  const cancelTicket = async () => {
    if (!ticketAccessToken) return;

    setCancelling(true);
    try {
      await api.delete(`/tickets/track/${ticketAccessToken}`);
      await loadTicket(ticketAccessToken);
      await loadQueues();
      toast.success("Your ticket has been cancelled.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setCancelling(false);
    }
  };

  const copyTicketLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Private tracking link copied.");
    } catch {
      toast.error("Couldn’t copy the link. Please copy it from your browser.");
    }
  };

  const closeTicket = () => {
    updateTicketUrl("");
    setTicket(null);
  };

  return (
    <div className="app-shell">
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3500,
          style: {
            border: "1px solid #e8e8ed",
            borderRadius: "12px",
            fontSize: "14px",
          },
        }}
      />
      <header className="topbar">
        <a
          className="brand"
          href="/"
          onClick={(event) => {
            event.preventDefault();
            setAdminMode(false);
            closeTicket();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          <span className="brand-icon">
            <Ticket size={19} strokeWidth={2.2} />
          </span>
          <span>queueless</span>
        </a>
        <nav className="topnav" aria-label="Main navigation">
          {adminMode ? (
            <button
              type="button"
              className="nav-cta"
              onClick={() => {
                setAdminMode(false);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              Customer view <ArrowUpRight size={15} />
            </button>
          ) : (
            <>
              <a className="nav-link" href="#queues">
                Find a queue
              </a>
              <a className="nav-link" href="#how-it-works">
                How it works
              </a>
              <button
                type="button"
                className="nav-cta nav-business"
                onClick={() => {
                  setAdminMode(true);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                {adminSignedIn ? "Business dashboard" : "For businesses"}
                <ArrowUpRight size={15} />
              </button>
            </>
          )}
        </nav>
      </header>

      <main>
        {adminMode ? (
          <AdminPortal
            onAuthChange={setAdminSignedIn}
          />
        ) : (
          <>
            {ticketAccessToken && (
          <TicketPanel
            ticket={ticket}
            loading={ticketLoading}
            cancelling={cancelling}
            onCancel={cancelTicket}
            onCopyLink={copyTicketLink}
            onClose={closeTicket}
          />
        )}

        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              A better way to wait
            </div>
            <h1>
              Your place in line.
              <br />
              <span>Without the line.</span>
            </h1>
            <p className="hero-description">
              Join from wherever you are. We’ll keep your place and let you
              know when it’s your turn.
            </p>
            <a className="button button-primary hero-button" href="#queues">
              Find a queue <ArrowDown size={16} />
            </a>
            <div className="hero-note">
              <ShieldCheck size={16} />
              No account needed. Your ticket is private.
            </div>
          </div>

          <div className="hero-art" aria-label="QueueLess ticket preview">
            <div className="art-glow" />
            <div className="preview-orbit orbit-one" />
            <div className="preview-orbit orbit-two" />
            <div className="ticket-preview">
              <div className="preview-top">
                <span className="preview-label">YOUR TICKET</span>
                <span className="live-pill">
                  <span /> LIVE
                </span>
              </div>
              <div className="preview-token">A<span>024</span></div>
              <div className="preview-divider">
                <span />
                <span />
              </div>
              <div className="preview-bottom">
                <div>
                  <span className="preview-caption">PEOPLE AHEAD</span>
                  <strong>03</strong>
                </div>
                <div className="preview-progress" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            </div>
            <div className="floating-note">
              <span className="floating-icon">
                <Check size={15} />
              </span>
              You’re all set
            </div>
            <div className="art-caption">
              <Sparkles size={14} />
              Your time is yours again.
            </div>
          </div>
        </section>

        <section className="queues-section" id="queues">
          <div className="section-heading">
            <div>
              <div className="eyebrow section-eyebrow">READY WHEN YOU ARE</div>
              <h2>Choose where you’re headed</h2>
              <p>Pick a queue and save your spot in seconds.</p>
            </div>
            <label className="search-box">
              <Search size={17} />
              <input
                aria-label="Search queues"
                placeholder="Search queues"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className="search-clear"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                >
                  <X size={15} />
                </button>
              )}
            </label>
          </div>

          {queuesLoading ? (
            <div className="loading-state">
              <LoaderCircle className="spin" size={22} />
              <span>Finding open queues…</span>
            </div>
          ) : queuesError ? (
            <div className="empty-state">
              <div className="empty-icon">
                <MapPin size={22} />
              </div>
              <h3>Queues aren’t available right now</h3>
              <p>{queuesError}</p>
              <button
                type="button"
                className="button button-secondary"
                onClick={loadQueues}
              >
                Try again
              </button>
            </div>
          ) : visibleQueues.length ? (
            <div className="queue-grid">
              {visibleQueues.map((queue) => (
                <article className="queue-card" key={queue._id}>
                  <div className="queue-card-top">
                    <span className="queue-symbol">
                      <MapPin size={18} />
                    </span>
                    <span className="open-status">
                      <span /> Open
                    </span>
                  </div>
                  <h3>{queue.name}</h3>
                  <p className="queue-description">
                    {queue.description || "Join the line and wait your way."}
                  </p>
                  <div className="queue-card-bottom">
                    <div className="waiting-count">
                      <Users size={16} />
                      <span>
                        <strong>{queue.waitingCount ?? 0}</strong> waiting
                      </span>
                    </div>
                    <button
                      type="button"
                      className="join-button"
                      onClick={() => setSelectedQueue(queue)}
                    >
                      Join queue <ArrowRight size={16} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">
                {search ? <Search size={22} /> : <Clock3 size={22} />}
              </div>
              <h3>{search ? "No matching queues" : "No open queues just yet"}</h3>
              <p>
                {search
                  ? "Try another search to find the place you need."
                  : "Check back soon. Active queues will show up here."}
              </p>
            </div>
          )}
        </section>

        <section className="how-section" id="how-it-works">
          <div className="how-heading">
            <div className="eyebrow section-eyebrow">SIMPLE BY DESIGN</div>
            <h2>More living. Less lining up.</h2>
          </div>
          <div className="steps-grid">
            <Step number="01" title="Pick your place">
              Find an open queue and tell us who’s coming.
            </Step>
            <Step number="02" title="Keep your day moving">
              Your ticket updates live while you do your thing.
            </Step>
            <Step number="03" title="Arrive right on time">
              We’ll let you know when you’re getting close.
            </Step>
          </div>
        </section>
          </>
        )}
      </main>

      <footer className="footer">
        <a className="brand footer-brand" href="/">
          <span className="brand-icon">
            <Ticket size={17} strokeWidth={2.2} />
          </span>
          <span>queueless</span>
        </a>
        <span>Good things come to those who don’t wait.</span>
      </footer>

      {selectedQueue && !adminMode && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedQueue(null);
          }}
        >
          <section
            className="join-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="join-title"
          >
            <button
              type="button"
              className="modal-close"
              aria-label="Close"
              onClick={() => setSelectedQueue(null)}
            >
              <X size={19} />
            </button>
            <span className="modal-icon">
              <Ticket size={20} />
            </span>
            <div className="eyebrow section-eyebrow">SAVE YOUR SPOT</div>
            <h2 id="join-title">Join {selectedQueue.name}</h2>
            <p className="modal-description">
              Add your name and we’ll create a private ticket just for you.
            </p>
            <form onSubmit={joinSelectedQueue}>
              <label className="form-label" htmlFor="customer-name">
                Your name
              </label>
              <input
                id="customer-name"
                className="form-input"
                autoComplete="name"
                maxLength={100}
                required
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
                placeholder="e.g. Alex Morgan"
                autoFocus
              />
              <label className="form-label" htmlFor="customer-phone">
                Phone number <span>optional</span>
              </label>
              <input
                id="customer-phone"
                className="form-input"
                autoComplete="tel"
                maxLength={20}
                value={customerPhone}
                onChange={(event) => setCustomerPhone(event.target.value)}
                placeholder="For staff to reach you"
              />
              <button
                type="submit"
                className="button button-primary modal-submit"
                disabled={joining}
              >
                {joining ? (
                  <>
                    <LoaderCircle className="spin" size={17} />
                    Saving your spot…
                  </>
                ) : (
                  <>
                    Join queue <ArrowRight size={17} />
                  </>
                )}
              </button>
              <div className="form-footnote">
                <ShieldCheck size={14} />
                Your tracking link is private. No account needed.
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

function Step({ number, title, children }) {
  return (
    <article className="step-card">
      <span className="step-number">{number}</span>
      <h3>{title}</h3>
      <p>{children}</p>
    </article>
  );
}

function TicketPanel({ ticket, loading, cancelling, onCancel, onCopyLink, onClose }) {
  if (loading && !ticket) {
    return (
      <section className="ticket-panel ticket-loading">
        <LoaderCircle className="spin" size={20} />
        <span>Loading your ticket…</span>
      </section>
    );
  }

  if (!ticket) {
    return (
      <section className="ticket-panel ticket-not-found">
        <div>
          <strong>We couldn’t find this ticket.</strong>
          <p>Check that you opened the private link from your confirmation.</p>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Close ticket message"
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </section>
    );
  }

  const isWaiting = ticket.status === "waiting";
  const statusLabel = formatStatus(ticket.status);

  return (
    <section className="ticket-panel" aria-live="polite">
      <div className="ticket-panel-main">
        <div className="ticket-status-icon">
          {isWaiting ? <Clock3 size={19} /> : <CheckCircle2 size={19} />}
        </div>
        <div className="ticket-copy">
          <div className="ticket-title-row">
            <span className="ticket-queue">{ticket.queueName || "Your queue"}</span>
            <span className={`status-badge status-${ticket.status}`}>
              <span />
              {statusLabel}
            </span>
          </div>
          <strong className="ticket-token">
            Ticket {ticket.tokenNumber}
          </strong>
          <span className="ticket-customer">For {ticket.customerName}</span>
        </div>
        <div className="ticket-position">
          <span className="position-number">
            {isWaiting && ticket.peopleAhead !== null
              ? ticket.peopleAhead
              : "—"}
          </span>
          <span className="position-label">people ahead</span>
        </div>
      </div>
      <div className="ticket-panel-actions">
        <button
          type="button"
          className="text-button"
          onClick={onCopyLink}
          title="Copy your private tracking link"
        >
          <ArrowUpRight size={15} />
          Copy tracking link
        </button>
        {isWaiting && (
          <button
            type="button"
            className="text-button text-button-muted"
            onClick={onCancel}
            disabled={cancelling}
          >
            {cancelling ? "Cancelling…" : "Cancel ticket"}
          </button>
        )}
        <button
          type="button"
          className="ticket-dismiss"
          aria-label="Close ticket"
          onClick={onClose}
        >
          <X size={17} />
        </button>
      </div>
    </section>
  );
}

export default App;
