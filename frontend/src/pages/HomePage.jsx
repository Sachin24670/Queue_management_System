import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  Check,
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
import toast from "react-hot-toast";
import { useNavigate, useParams } from "react-router-dom";
import {
  getErrorMessage,
} from "../handlers/client.js";
import { getActiveQueues } from "../handlers/queue.handlers.js";
import { joinQueue } from "../handlers/ticket.handlers.js";

function HomePage() {
  const navigate = useNavigate();
  const { queueId } = useParams();
  const [queues, setQueues] = useState([]);
  const [queuesLoading, setQueuesLoading] = useState(true);
  const [queuesError, setQueuesError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedQueue, setSelectedQueue] = useState(null);
  const [dismissedQueueId, setDismissedQueueId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [joining, setJoining] = useState(false);

  const visibleQueues = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return queues;

    return queues.filter((queue) =>
      `${queue.name} ${queue.description}`.toLowerCase().includes(query),
    );
  }, [queues, search]);

  const loadQueues = async () => {
    setQueuesLoading(true);
    setQueuesError("");
    try {
      setQueues(await getActiveQueues());
    } catch (error) {
      setQueuesError(getErrorMessage(error));
    } finally {
      setQueuesLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    getActiveQueues()
      .then((nextQueues) => {
        if (active) setQueues(nextQueues);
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

  const linkedQueue = queues.find((queue) => queue._id === queueId) || null;
  const joinModalQueue =
    queueId && dismissedQueueId !== queueId ? linkedQueue : selectedQueue;

  const queueLinkUnavailable =
    Boolean(queueId) &&
    !queuesLoading &&
    !queuesError &&
    !queues.some((queue) => queue._id === queueId);

  const joinSelectedQueue = async (event) => {
    event.preventDefault();
    if (!joinModalQueue) return;

    setJoining(true);
    try {
      const ticket = await joinQueue(joinModalQueue._id, {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim() || undefined,
      });
      setSelectedQueue(null);
      setCustomerName("");
      setCustomerPhone("");
      toast.success("You’re in the queue.");
      navigate(`/ticket/${encodeURIComponent(ticket.accessToken)}`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setJoining(false);
    }
  };

  return (
    <>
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
            Join from wherever you are. We’ll keep your place and let you know
            when it’s your turn.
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
            <div className="preview-token">
              A<span>024</span>
            </div>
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
            <h2>{queueId ? "Join this queue" : "Choose where you’re headed"}</h2>
            <p>
              {queueId
                ? "You scanned a queue code. Add your name to reserve your place."
                : "Pick a queue and save your spot in seconds."}
            </p>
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

        {queueLinkUnavailable && (
          <div className="queue-link-unavailable" role="status">
            <strong>This queue is not accepting customers right now.</strong>
            <span>It may be paused or the QR code may be out of date.</span>
          </div>
        )}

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

      {joinModalQueue && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedQueue(null);
              if (queueId) setDismissedQueueId(queueId);
            }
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
              onClick={() => {
                setSelectedQueue(null);
                if (queueId) setDismissedQueueId(queueId);
              }}
            >
              <X size={19} />
            </button>
            <span className="modal-icon">
              <Ticket size={20} />
            </span>
            <div className="eyebrow section-eyebrow">SAVE YOUR SPOT</div>
            <h2 id="join-title">Join {joinModalQueue.name}</h2>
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
    </>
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

export default HomePage;
