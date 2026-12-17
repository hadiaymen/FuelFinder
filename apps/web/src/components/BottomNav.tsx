import { NavLink, useLocation } from 'react-router-dom';
import { MaterialSymbol } from './MaterialSymbol';

const items = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/orders', label: 'Orders', icon: 'local_shipping', end: false },
  { to: '/orders?tab=history', label: 'History', icon: 'history', end: false },
  { to: '/profile', label: 'Profile', icon: 'person', end: false },
];

/**
 * Bottom navigation dock — Stitch project, exact spec:
 * `fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-40px)] max-w-[350px]
 *  bg-charcoal text-on-charcoal rounded-lg px-4 py-2.5
 *  shadow-[0_10px_24px_rgba(0,0,0,0.14)] z-30`.
 * Four icon-only 44x44 tabs (Material Symbols Outlined); the active tab
 * gets the cyan-blue background with a filled icon. Shown only on the four
 * main tab screens — Layout decides; never on the order-flow screens.
 */
export function BottomNav() {
  const { pathname, search } = useLocation();
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-4 left-1/2 z-30 w-[calc(100%-40px)] max-w-[350px] -translate-x-1/2 rounded-lg bg-charcoal px-4 py-2.5 text-on-charcoal shadow-[0_10px_24px_rgba(0,0,0,0.14)]"
    >
      <ul className="grid grid-cols-4 items-center">
        {items.map((item) => {
          const active =
            item.to === '/orders?tab=history'
              ? pathname === '/orders' && search.includes('tab=history')
              : item.end
                ? pathname === item.to
                : pathname === item.to && !search.includes('tab=history');
          return (
            <li key={item.label} className="flex justify-center">
              <NavLink
                to={item.to}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`flex h-11 w-11 items-center justify-center rounded transition-colors duration-state-change ${
                  active ? 'bg-cyan-blue text-on-charcoal' : 'text-on-charcoal/80 hover:text-on-charcoal'
                }`}
              >
                <MaterialSymbol name={item.icon} size={22} filled={active} />
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
