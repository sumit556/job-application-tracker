import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { applyTheme, getInitialTheme, saveTheme } from "../utils/theme";
import { useAuth } from "../context/AuthContext";

function Header() {
  const [theme, setTheme] = useState(getInitialTheme);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    applyTheme(theme);
    saveTheme(theme);
  }, [theme]);

  const nextTheme = theme === "dark" ? "light" : "dark";

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <header className="app-header">
      <div className="app-header__inner">
        <Link to="/" className="brand">
          <span className="brand__mark" aria-hidden="true">
            JT
          </span>
          <span className="brand__text">Job Application Tracker</span>
        </Link>
        <div className="app-header__actions">
          {user && (
            <span className="header-user" title={user.email}>
              {user.name}
            </span>
          )}
          <button
            type="button"
            className="button button-secondary button-small"
            aria-label={`Switch to ${nextTheme} mode`}
            onClick={() => setTheme(nextTheme)}
          >
            {nextTheme === "dark" ? "Dark mode" : "Light mode"}
          </button>
          {user ? (
            <>
              <Link to="/add" className="button button-primary">
                Add application
              </Link>
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={handleLogout}
              >
                Log out
              </button>
            </>
          ) : (
            <Link to="/login" className="button button-primary">
              Log in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;