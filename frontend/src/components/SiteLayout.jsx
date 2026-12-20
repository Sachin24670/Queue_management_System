import { useEffect } from "react";
import { ArrowUpRight, Ticket } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

function SiteLayout({ children }) {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith("/admin");
  const hasAdminToken = Boolean(
    sessionStorage.getItem("queueless_admin_token"),
  );

  useEffect(() => {
    if (location.hash) {
      requestAnimationFrame(() => {
        document
          .getElementById(location.hash.slice(1))
          ?.scrollIntoView({ behavior: "smooth" });
      });
      return;
    }

    window.scrollTo({ top: 0, behavior: "auto" });
  }, [location.hash, location.pathname]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/">
          <span className="brand-icon">
            <Ticket size={19} strokeWidth={2.2} />
          </span>
          <span>queueless</span>
        </Link>
        <nav className="topnav" aria-label="Main navigation">
          {isAdmin ? (
            <Link className="nav-cta nav-business" to="/">
              Customer view <ArrowUpRight size={15} />
            </Link>
          ) : (
            <>
              <Link className="nav-link" to="/#queues">
                Find a queue
              </Link>
              <Link className="nav-link" to="/#how-it-works">
                How it works
              </Link>
              <Link
                className="nav-cta nav-business"
                to={hasAdminToken ? "/admin" : "/admin/login"}
              >
                {hasAdminToken ? "Business dashboard" : "For businesses"}
                <ArrowUpRight size={15} />
              </Link>
            </>
          )}
        </nav>
      </header>

      <main>{children}</main>

      <footer className="footer">
        <Link className="brand footer-brand" to="/">
          <span className="brand-icon">
            <Ticket size={17} strokeWidth={2.2} />
          </span>
          <span>queueless</span>
        </Link>
        <span>Good things come to those who don’t wait.</span>
      </footer>
    </div>
  );
}

export default SiteLayout;
