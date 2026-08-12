import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import NotificationBell from '../notifications/NotificationBell.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <Link to="/dashboard" className="navbar-brand">Skill Barter</Link>
        <div className="navbar-links">
          <Link to="/requests">Barter Requests</Link>
          <NotificationBell />
          {user && <span className="navbar-user">{user.fullName}</span>}
          <button className="link-button" onClick={handleLogout}>Log out</button>
        </div>
      </div>
    </nav>
  );
}
