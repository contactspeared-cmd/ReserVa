import { useState } from "react";
import { Outlet, Link } from "react-router-dom";
import Sidebar from "./Sidebar";
import { useAuth } from "../context/AuthContext";

export default function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuth();

  return (
    <div className="layout">
      {/* Mobile Header Bar */}
      <header className="admin-mobile-header">
        <button
          type="button"
          className="admin-hamburger"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle navigation menu"
        >
          <i className={`fa-solid ${mobileOpen ? 'fa-xmark' : 'fa-bars'}`} />
        </button>
        <Link to="/admin" className="admin-mobile-brand">
          <img src="/wmsu-seal.png" alt="WMSU" className="admin-mobile-seal" />
          <span className="admin-mobile-title">ReserVa Admin</span>
        </Link>
        <div className="admin-mobile-badge">
          <span>{user?.name ? user.name.split(' ')[0] : 'Admin'}</span>
        </div>
      </header>

      {/* Backdrop overlay when sidebar is open on mobile */}
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Modern Sidebar */}
      <Sidebar isOpen={mobileOpen} onClose={() => setMobileOpen(false)} />

      {/* Main page content */}
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
