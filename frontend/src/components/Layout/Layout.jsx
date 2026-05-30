import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import NotificationBell from '../NotificationBell/NotificationBell';
import styles from './Layout.module.css';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link to="/dashboard" className={styles.brand} aria-label="CodeBoard dashboard">
          <span className={styles.logoMark}>CB</span>
          <span>CodeBoard</span>
        </Link>

        <div className={styles.navRight}>
          <span className={styles.username}>@{user?.username}</span>
          <NotificationBell />
          <button className="button buttonGhost" type="button" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}

