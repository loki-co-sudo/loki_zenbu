import { NavLink } from 'react-router-dom';
import styles from './TabBar.module.css';

const TABS = [
  { to: '/', label: 'ホーム', icon: '🏠' },
  { to: '/favorites', label: 'お気に入り', icon: '⭐' },
  { to: '/settings', label: '設定', icon: '⚙️' },
] as const;

export function TabBar() {
  return (
    <nav className={styles.bar} aria-label="メインナビゲーション">
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.to === '/'}
          className={({ isActive }) => [styles.tab, isActive ? styles.active : ''].join(' ')}
        >
          <span className={styles.icon} aria-hidden="true">
            {tab.icon}
          </span>
          <span className={styles.label}>{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
