import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Copy,
  LoaderCircle,
  ShieldCheck,
  Ticket,
  Users,
} from "lucide-react";
import { io } from "socket.io-client";
import toast from "react-hot-toast";
import { Link, useParams } from "react-router-dom";
import { getErrorMessage, SOCKET_URL } from "../handlers/client.js";
import {
  cancelTicket,
  getTicket,
} from "../handlers/ticket.handlers.js";

const ticketEvents = ["called", "completed", "skipped", "cancelled"];

function TicketPage() {
  const { accessToken } = useParams();
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);

  const refreshTicket = useCallback(async () => {
    if (!accessToken) return;
    try {
      setTicket(await getTicket(accessToken));
    } catch (error) {
      setTicket(null);
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    let active = true;

    getTicket(accessToken)
      .then((nextTicket) => {
        if (active) setTicket(nextTicket);
      })
      .catch((error) => {
        if (active) {
          setTicket(null);
          toast.error(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken]);

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      auth: { ticketAccessToken: accessToken },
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
    ticketEvents.forEach((event) => {
      socket.on(`ticket:${event}`, refreshTicket);
    });

    return () => socket.disconnect();
  }, [accessToken, refreshTicket]);

  const handleCancel = async () => {
    setCancelling(true);
    try {
      await cancelTicket(accessToken);
      await refreshTicket();
      toast.success("Your ticket has been cancelled.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setCancelling(false);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Private tracking link copied.");
    } catch {
      toast.error("Couldn’t copy the link. Copy it from your browser instead.");
    }
  };

  if (loading) {
    return (
      <section className="tracking-page tracking-loading">
        <LoaderCircle className="spin" size={24} />
        <span>Finding your ticket…</span>
      </section>
    );
  }

  if (!ticket) {
    return (
      <section className="tracking-page tracking-missing">
        <div className="empty-icon">
          <Ticket size={22} />
        </div>
        <h1>Ticket not found</h1>
        <p>This private link may be incorrect or no longer available.</p>
        <Link className="button button-primary" to="/">
          <ArrowLeft size={16} />
          Back to queues
        </Link>
      </section>
    );
  }

  const isWaiting = ticket.status === "waiting";
  const isCalled = ticket.status === "called";

  return (
    <section className="tracking-page">
      <div className="tracking-intro">
        <div className="eyebrow section-eyebrow">YOUR PRIVATE TICKET</div>
        <h1>You’re in the queue.</h1>
        <p>Keep this page open for live updates on your place in line.</p>
      </div>

      <article className="tracking-card">
        <div className="tracking-card-head">
          <div className="tracking-brand">
            <span className="brand-icon">
              <Ticket size={18} />
            </span>
            <span>queueless</span>
          </div>
          <span className={`status-badge status-${ticket.status}`}>
            <span />
            {ticket.status}
          </span>
        </div>

        <div className="tracking-number-area">
          <span className="tracking-label">{ticket.queueName || "Queue"}</span>
          <strong className="tracking-token">#{ticket.tokenNumber}</strong>
          <span className="tracking-customer">Ticket for {ticket.customerName}</span>
        </div>

        <div className="tracking-position">
          <div className="tracking-position-icon">
            {isWaiting ? <Users size={19} /> : <CheckCircle2 size={19} />}
          </div>
          <div>
            <strong>
              {isWaiting
                ? ticket.peopleAhead === 0
                  ? "You’re next"
                  : `${ticket.peopleAhead} ${
                      ticket.peopleAhead === 1 ? "person" : "people"
                    } ahead`
                : isCalled
                  ? "It’s your turn"
                  : `Ticket ${ticket.status}`}
            </strong>
            <span>
              {isWaiting
                ? "We’ll update your place automatically."
                : isCalled
                  ? "Please make your way to the counter."
                  : "Your ticket is no longer waiting."}
            </span>
          </div>
          {isWaiting && (
            <span className="live-indicator">
              <span /> LIVE
            </span>
          )}
        </div>

        <div className="tracking-card-footer">
          <span>
            <ShieldCheck size={14} />
            Only someone with this link can view your ticket.
          </span>
          <button type="button" className="text-button" onClick={copyLink}>
            <Copy size={14} />
            Copy link
          </button>
        </div>
      </article>

      <div className="tracking-actions">
        {isWaiting && (
          <button
            type="button"
            className="button button-secondary"
            onClick={handleCancel}
            disabled={cancelling}
          >
            {cancelling ? (
              <LoaderCircle className="spin" size={16} />
            ) : (
              <Clock3 size={16} />
            )}
            {cancelling ? "Cancelling…" : "Cancel ticket"}
          </button>
        )}
        <Link className="back-link" to="/">
          <ArrowLeft size={15} />
          Browse other queues
        </Link>
      </div>
      <p className="tracking-private-note">
        Your ticket link is private. Keep it somewhere safe.
      </p>
    </section>
  );
}

export default TicketPage;
