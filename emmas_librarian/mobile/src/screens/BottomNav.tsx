import React from 'react';
import { Link, useLocation } from 'react-router-dom';

const ITEMS = [
  {
    to: '/projects',
    label: 'Projetos',
    icon: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  },
  { to: '/articles', label: 'Artigos', icon: 'M6 3h9l4 4v14H6zM14 3v5h5' },
  { to: '/diary', label: 'Diário', icon: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM9 8h6M9 12h6' },
  { to: '/settings', label: 'Ajustes', icon: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 12h2M18 12h2M12 4v2M12 18v2' },
] as const;

/** The tab an address belongs to: a project's diary is Diário, anything else inside a project is Artigos. */
function tabOfPath(path: string): string {
  if (/^\/projects\/[^/]+\/diary/.test(path)) return '/diary';
  if (/^\/(projects\/.+|articles)/.test(path)) return '/articles';
  return path;
}

/**
 * The bar at the bottom of the top-level screens.
 *
 * @example <BottomNav />
 */
export const BottomNav: React.FC = () => {
  const current = tabOfPath(useLocation().pathname);
  return (
    <nav className="m-bottomnav" aria-label="Navegação principal">
      {ITEMS.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          className={`m-bottomnav__item${item.to === current ? ' is-active' : ''}`}
          aria-current={item.to === current ? 'page' : undefined}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={item.icon} />
          </svg>
          {item.label}
        </Link>
      ))}
    </nav>
  );
};
