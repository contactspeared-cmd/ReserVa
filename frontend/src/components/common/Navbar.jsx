import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Logo, Button } from './UIComponents';
import { Icon } from './Icons';

const userNav = [
  { label: "Slots", path: "/slots" },
  { label: "Vehicles", path: "/vehicles" },
  { label: "My Reservations", path: "/reservations" },
];

const adminNav = [
  { label: "Dashboard", path: "/admin/dashboard" },
  { label: "Zones", path: "/admin/zones" },
  { label: "Slots", path: "/admin/slots" },
  { label: "Vehicles", path: "/admin/vehicles" },
  { label: "Reservations", path: "/admin/reservations" },
];

export function Navbar({ role = "user", currentUser, onLogout }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const items = role === "admin" ? adminNav : userNav;
  const currentPath = location.pathname;

  const initials = currentUser?.name
    ? currentUser.name
        .split(" ")
        .map((p) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : role === "admin"
    ? "AR"
    : "JD";

  const displayName = currentUser?.name || (role === "admin" ? "Admin Reyes" : "Juan Dela Cruz");

  const handleLogout = () => {
    if (onLogout) {
      onLogout();
    } else {
      localStorage.removeItem("reserva_user");
      navigate("/login");
    }
  };

  return (
    <header className={`navbar ${role === "user" ? "navbar-user" : "navbar-admin"}`}>
      <div className="nav-inner">
        <button
          className="logo-button"
          onClick={() => navigate(role === "admin" ? "/admin/dashboard" : "/slots")}
          type="button"
        >
          <Logo />
        </button>

        <nav className={`nav-links ${open ? "nav-open" : ""}`}>
          <div className="mobile-menu-head">
            <Logo />
            <button className="icon-button" onClick={() => setOpen(false)} type="button">
              <Icon name="x" />
            </button>
          </div>

          {items.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={currentPath === item.path ? "active" : ""}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </Link>
          ))}

          <div className="mobile-profile">
            <span className="avatar">{initials}</span>
            <div>
              <strong>{displayName}</strong>
              <small>{role === "admin" ? "Administrator" : "Student"}</small>
            </div>
          </div>
          <Button
            variant="ghost"
            icon="logout"
            onClick={handleLogout}
            className="mobile-logout"
          >
            Log out
          </Button>
        </nav>

        <div className="nav-user">
          <span className="avatar">{initials}</span>
          <div>
            <strong>{displayName}</strong>
            {role === "admin" && <small>ADMIN</small>}
          </div>
          <Button variant="ghost" icon="logout" onClick={handleLogout}>
            Log out
          </Button>
        </div>

        <button className="menu-button" onClick={() => setOpen(true)} type="button">
          <Icon name="menu" />
        </button>
      </div>
    </header>
  );
}
