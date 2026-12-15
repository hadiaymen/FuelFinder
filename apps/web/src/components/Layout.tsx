import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Fuel, LayoutDashboard, LogOut, PlusCircle, ReceiptText, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { Button } from './ui/button';
import { cn } from './ui/utils';

function NavItem({ to, label, icon }: { to: string; label: string; icon: React.ReactNode }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
          isActive
            ? 'bg-brand-espresso text-brand-cream'
            : 'text-brand-espresso/80 hover:bg-brand-cream/70 hover:text-brand-espresso',
        )
      }
    >
      {icon}
      {label}
    </NavLink>
  );
}

export function Layout() {
  const { user, logout, isAdmin, isStudent } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen flex-col bg-brand-surface text-brand-espresso">
      <header className="sticky top-0 z-40 border-b border-brand-warm/40 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-lg bg-brand-espresso font-serif text-base font-bold text-brand-cream">
              CF
            </span>
            <span className="leading-tight">
              <span className="block font-serif text-lg font-bold tracking-tight">
                CampusFuel
              </span>
              <span className="block text-[11px] font-medium uppercase tracking-widest text-brand-mocha">
                CUSAT School of Engineering
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            <NavItem to="/" label="Home" icon={<Fuel className="size-4" />} />
            {isStudent && (
              <>
                <NavItem to="/orders" label="My orders" icon={<ReceiptText className="size-4" />} />
                <NavItem to="/order/new" label="New order" icon={<PlusCircle className="size-4" />} />
              </>
            )}
            {isAdmin && (
              <NavItem
                to="/admin"
                label="Admin"
                icon={<ShieldCheck className="size-4" />}
              />
            )}
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <Link
                  to="/profile"
                  className="hidden items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-brand-espresso hover:bg-brand-cream/70 sm:flex"
                >
                  <User className="size-4" />
                  {user.fullName.split(' ')[0]}
                  {user.studentProfile?.verificationStatus === 'PENDING' && (
                    <span className="rounded-full bg-brand-amber/15 px-2 py-0.5 text-[11px] font-semibold text-brand-amber">
                      Pending approval
                    </span>
                  )}
                </Link>
                <Button variant="outline" size="sm" onClick={handleLogout}>
                  <LogOut className="size-4" />
                  <span className="hidden sm:inline">Log out</span>
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/login">Log in</Link>
                </Button>
                <Button size="sm" asChild>
                  <Link to="/register">Register</Link>
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Mobile secondary nav */}
        <nav className="flex items-center gap-1 overflow-x-auto border-t border-brand-warm/30 px-4 py-2 md:hidden">
          <NavItem to="/" label="Home" icon={<Fuel className="size-4" />} />
          {isStudent && (
            <>
              <NavItem to="/orders" label="My orders" icon={<ReceiptText className="size-4" />} />
              <NavItem to="/order/new" label="New order" icon={<PlusCircle className="size-4" />} />
            </>
          )}
          {isAdmin && (
            <NavItem to="/admin" label="Admin" icon={<ShieldCheck className="size-4" />} />
          )}
          {user && (
            <NavItem to="/profile" label="Profile" icon={<User className="size-4" />} />
          )}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-brand-warm/40 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-brand-mocha sm:flex-row sm:items-center sm:justify-between">
          <p>
            <span className="font-semibold text-brand-espresso">CampusFuel</span> — campus
            petrol delivery for CUSAT School of Engineering.
          </p>
          <p className="flex items-center gap-1.5">
            <LayoutDashboard className="size-4" />
            Live status and pricing come from the CampusFuel API.
          </p>
        </div>
      </footer>
    </div>
  );
}
