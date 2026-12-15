import { NavLink, Outlet } from 'react-router-dom';
import {
  CreditCard,
  Gauge,
  IndianRupee,
  MapPin,
  ReceiptText,
  Settings,
  Users,
} from 'lucide-react';
import { cn } from '../../components/ui/utils';

const items = [
  { to: '/admin', label: 'Dashboard', icon: <Gauge className="size-4" />, end: true },
  { to: '/admin/orders', label: 'Orders', icon: <ReceiptText className="size-4" /> },
  { to: '/admin/students', label: 'Students', icon: <Users className="size-4" /> },
  { to: '/admin/pricing', label: 'Pricing', icon: <IndianRupee className="size-4" /> },
  { to: '/admin/payments', label: 'Payments', icon: <CreditCard className="size-4" /> },
  { to: '/admin/locations', label: 'Locations', icon: <MapPin className="size-4" /> },
  { to: '/admin/settings', label: 'Settings', icon: <Settings className="size-4" /> },
];

export function AdminLayout() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold">Admin</h1>
        <p className="text-brand-mocha">
          CampusFuel operations — orders, students, pricing and payments.
        </p>
      </div>
      <nav className="flex flex-wrap gap-1 rounded-xl border border-brand-warm/40 bg-white p-1.5">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-brand-espresso text-brand-cream'
                  : 'text-brand-espresso/80 hover:bg-brand-cream/70',
              )
            }
          >
            {item.icon}
            {item.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}
