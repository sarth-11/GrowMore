import { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Header.css';

const Header = () => {
  const { user, startups, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const switcherRef = useRef(null);

  const closeSwitcher = () => {
    if (switcherRef.current) {
      switcherRef.current.open = false;
    }
  };

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (switcherRef.current && !switcherRef.current.contains(event.target)) {
        closeSwitcher();
      }
    };

    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, []);

  // Which "hat" the person is wearing is decided by the page they are on.
  const currentStartup = startups.find((startup) =>
    location.pathname.startsWith(`/startups/${startup._id}`)
  );

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="header">
      <Link to={user ? '/dashboard' : '/'} className="brand">
        Grow<span>More</span>
      </Link>

      <nav className="header-actions">
        {user ? (
          <>
            <Link to="/startups/new" className="btn btn-primary btn-create">
              + Create startup
            </Link>

            <details className="switcher" ref={switcherRef}>
              <summary>
                <span className="switcher-label">{currentStartup ? 'Startup' : 'Personal'}</span>
                <span className="switcher-name">{currentStartup ? currentStartup.name : user.name}</span>
              </summary>

              <div className="switcher-menu" onClick={closeSwitcher}>
                <Link
                  to="/dashboard"
                  className={`switcher-item${currentStartup ? '' : ' is-current'}`}
                >
                  <strong>{user.name}</strong>
                  <span>Personal · browse and back campaigns</span>
                </Link>

                {startups.length > 0 && <p className="switcher-heading">Your startups</p>}

                {startups.map((startup) => (
                  <Link
                    key={startup._id}
                    to={`/startups/${startup._id}`}
                    className={`switcher-item${currentStartup?._id === startup._id ? ' is-current' : ''}`}
                  >
                    <strong>{startup.name}</strong>
                    <span>{startup.tagline}</span>
                  </Link>
                ))}
              </div>
            </details>

            <button type="button" className="btn btn-ghost" onClick={handleLogout}>
              Log out
            </button>
          </>
        ) : (
          <>
            <Link to="/login" className="btn btn-ghost">
              Log in
            </Link>
            <Link to="/register" className="btn btn-primary">
              Sign up
            </Link>
          </>
        )}
      </nav>
    </header>
  );
};

export default Header;
