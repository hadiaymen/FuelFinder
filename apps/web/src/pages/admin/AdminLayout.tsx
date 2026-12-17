import { NavLink, Outlet } from 'react-router-dom';
import { MaterialSymbol } from '../../components/MaterialSymbol';
import { cn } from '../../components/ui/utils';

const items = [
  { to: '/admin', label: 'Dashboard', icon: 'dashboard', end: true },
  { to: '/admin/orders', label: 'Orders', icon: 'receipt_long' },
  { to: '/admin/students', label: 'Students', icon: 'group' },
  { to: '/admin/pricing', label: 'Pricing', icon: 'currency_rupee' },
  { to: '/admin/payments', label: 'Payments', icon: 'credit_card' },
  { to: '/admin/locations', label: 'Locations', icon: 'location_on' },
  { to: '/admin/settings', label: 'Settings', icon: 'settings' },
];

export function AdminLayout() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold">Admin</h1>
        <p className="text-muted-text">
          PETRO operations — orders, students, pricing and payments.
        </p>
      </div>
      <nav className="flex flex-wrap gap-1 rounded-lg border border-light-outline bg-light-surface p-1.5">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-charcoal text-on-charcoal'
                  : 'text-main-text/80 hover:bg-light-surface-subtle',
              )
            }
          >
            <MaterialSymbol name={item.icon} size={18} />
            {item.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}
