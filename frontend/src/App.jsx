import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";
import { Toaster } from "react-hot-toast";
import AdminDashboardPage from "./pages/AdminDashboardPage.jsx";
import AdminAuthPage from "./pages/AdminAuthPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import SiteLayout from "./components/SiteLayout.jsx";
import TicketPage from "./pages/TicketPage.jsx";

import "./App.css";

function ProtectedAdminRoute({ children }) {
  const token = sessionStorage.getItem("queueless_admin_token");
  return token ? children : <Navigate to="/admin/login" replace />;
}

function NotFoundPage() {
  return (
    <section className="not-found-page">
      <span className="not-found-code">404</span>
      <h1>This page isn’t in the queue.</h1>
      <p>The address may be wrong, or this page may have moved.</p>
      <Link className="button button-primary" to="/">
        Back to QueueLess
      </Link>
    </section>
  );
}

function App() {
  return (
    <BrowserRouter>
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
      <SiteLayout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/join/:queueId" element={<HomePage />} />
          <Route path="/ticket/:accessToken" element={<TicketPage />} />
          <Route
            path="/admin/login"
            element={<AdminAuthPage mode="login" />}
          />
          <Route
            path="/admin/register"
            element={<AdminAuthPage mode="register" />}
          />
          <Route
            path="/admin"
            element={
              <ProtectedAdminRoute>
                <AdminDashboardPage />
              </ProtectedAdminRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </SiteLayout>
    </BrowserRouter>
  );
}

export default App;
