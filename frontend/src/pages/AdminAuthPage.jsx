import { useState } from "react";
import {
  ArrowRight,
  LoaderCircle,
  ShieldCheck,
  Store,
} from "lucide-react";
import toast from "react-hot-toast";
import { Link, useNavigate } from "react-router-dom";
import { getErrorMessage } from "../handlers/client.js";
import {
  loginAdmin,
  registerAdmin,
} from "../handlers/auth.handlers.js";

function AdminAuthPage({ mode }) {
  const navigate = useNavigate();
  const [values, setValues] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const isRegister = mode === "register";

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);

    try {
      const response = isRegister
        ? await registerAdmin(values)
        : await loginAdmin({
            email: values.email,
            password: values.password,
          });
      sessionStorage.setItem("queueless_admin_token", response.token);
      toast.success(isRegister ? "Your admin account is ready." : "Welcome back.");
      navigate("/admin", { replace: true });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="admin-auth-wrap">
      <div className="admin-auth-card">
        <div className="admin-auth-symbol">
          <Store size={21} />
        </div>
        <div className="eyebrow section-eyebrow">BUSINESS PORTAL</div>
        <h1>{isRegister ? "Create your account" : "Welcome back"}</h1>
        <p className="admin-auth-description">
          {isRegister
            ? "Set up your admin account to create and manage queues."
            : "Sign in to manage your queues and serve customers."}
        </p>
        <form onSubmit={handleSubmit}>
          {isRegister && (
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
                value={values.name}
                onChange={(event) =>
                  setValues((current) => ({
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
            value={values.email}
            onChange={(event) =>
              setValues((current) => ({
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
            autoComplete={isRegister ? "new-password" : "current-password"}
            minLength={8}
            maxLength={128}
            required
            value={values.password}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                password: event.target.value,
              }))
            }
            placeholder="At least 8 characters"
          />
          <button
            className="button button-primary modal-submit"
            type="submit"
            disabled={loading}
          >
            {loading ? (
              <>
                <LoaderCircle className="spin" size={17} />
                Please wait…
              </>
            ) : isRegister ? (
              <>
                Create account <ArrowRight size={17} />
              </>
            ) : (
              <>
                Sign in <ArrowRight size={17} />
              </>
            )}
          </button>
        </form>
        <Link
          className="auth-switch"
          to={isRegister ? "/admin/login" : "/admin/register"}
        >
          {isRegister
            ? "Already have an account? Sign in"
            : "New to QueueLess? Create an account"}
        </Link>
        <div className="admin-secure-note">
          <ShieldCheck size={14} />
          Secure access for queue administrators
        </div>
      </div>
    </section>
  );
}

export default AdminAuthPage;
