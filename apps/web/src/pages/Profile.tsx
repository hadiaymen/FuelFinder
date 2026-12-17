import { useState } from 'react';
import type { FormEvent } from 'react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useNavigate } from 'react-router-dom';
import { MaterialSymbol } from '../components/MaterialSymbol';
import { Input, Label } from '../components/ui/input';
import { Alert } from '../components/ui/feedback';
import { statusLabel } from '../lib/format';
import { cn } from '../components/ui/utils';

type InfoSection = 'support' | 'privacy' | 'terms' | null;

/**
 * Profile — Stitch 08, rebuilt as React.
 * The support / privacy / terms rows expand in place to show the existing
 * text; the edit-profile form sits below them, restyled to the project
 * tokens. All displayed data is the real student account.
 */
export function Profile() {
  const { user, verificationStatus, refresh, logout } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [vehicleNumber, setVehicleNumber] = useState(
    user?.studentProfile?.vehicleNumber ?? '',
  );
  const [department, setDepartment] = useState(user?.studentProfile?.department ?? '');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [openSection, setOpenSection] = useState<InfoSection>(null);

  if (!user) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      await api.updateProfile({
        fullName: fullName.trim() || undefined,
        phone: phone.trim() || undefined,
        vehicleNumber: vehicleNumber.trim() || undefined,
        department: department.trim() || undefined,
      });
      await refresh();
      setMessage('Profile updated.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update your profile.');
    } finally {
      setBusy(false);
    }
  };

  const sp = user.studentProfile;
  const initials = user.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  const verificationBadge =
    verificationStatus === 'APPROVED'
      ? { icon: 'verified', label: 'Verified Student' }
      : verificationStatus === 'PENDING'
        ? { icon: 'pending', label: 'Pending approval' }
        : verificationStatus === 'REJECTED'
          ? { icon: 'cancel', label: 'Rejected' }
          : null;

  const institutionLine = sp?.institution
    ? `${sp.institution} • ${sp.department ?? 'B.Tech'}`
    : (sp?.department ?? 'B.Tech');

  const infoRows: Array<{
    id: Exclude<InfoSection, null>;
    icon: string;
    label: string;
    body: string[];
  }> = [
    {
      id: 'support',
      icon: 'support_agent',
      label: 'Campus Support',
      body: [
        'Something wrong with an order or your account? Contact the PETRO administrator — quote your order ID (shown on the order page) so they can find it quickly. There is no in-app chat; the administrator replies directly.',
      ],
    },
    {
      id: 'privacy',
      icon: 'shield',
      label: 'Privacy Policy',
      body: [
        'PETRO is a campus-only service for CUSAT School of Engineering students. Your name, phone number, student ID and delivery locations are used only to fulfil your petrol orders and to verify your student account.',
        'UPI payments go directly to the merchant\u2019s UPI ID — no payment gateway stores your card or bank details. Cash orders are collected by the delivery person on handover.',
      ],
    },
    {
      id: 'terms',
      icon: 'description',
      label: 'Terms of Service',
      body: [
        'Delivery is available only inside the CUSAT SOE service area. Orders can be cancelled while they are still placed, awaiting payment, or under review.',
      ],
    },
  ];

  const inputClass =
    'min-h-[44px] bg-light-surface-subtle border-light-outline focus-visible:ring-cyan-blue';

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Header — Stitch 08 */}
      <header className="flex items-center justify-between">
        <h1 className="font-headline text-headline-md text-main-text">Profile</h1>
        {verificationBadge && (
          <span className="flex items-center gap-1 rounded bg-cyan-blue/15 px-3 py-1 font-label text-label-sm text-charcoal">
            <MaterialSymbol name={verificationBadge.icon} size={14} className="text-cyan-blue" filled />
            {verificationBadge.label}
          </span>
        )}
      </header>

      {/* Dark charcoal student identity card — Stitch 08 */}
      <section
        className="flex items-center gap-gutter-lg rounded-lg bg-charcoal p-gutter-xl text-on-charcoal shadow-[0_12px_28px_rgba(48,48,48,0.16)]"
        aria-label="Student profile"
      >
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-light-surface font-headline text-headline-md text-charcoal">
          {initials || '—'}
        </div>
        <div className="flex min-w-0 flex-col gap-gutter-xs">
          <h2 className="truncate font-title text-title-lg text-on-charcoal">
            {user.fullName}
          </h2>
          <p className="font-body text-body-sm tabular-nums text-light-grey">
            ID: {sp?.studentIdNumber ?? '—'}
          </p>
          <p className="font-label text-label-sm text-light-grey">{institutionLine}</p>
        </div>
      </section>

      {/* Contact & verification details — Stitch 08 */}
      <section
        className="flex flex-col gap-gutter-md rounded-lg bg-light-grey p-gutter-lg"
        aria-label="Account details"
      >
        <div className="flex items-center justify-between gap-gutter-md">
          <span className="font-body text-body-sm text-muted-text">Email</span>
          <span className="min-w-0 truncate font-title text-title-sm text-main-text">
            {user.email}
          </span>
        </div>
        <div className="flex items-center justify-between gap-gutter-md border-t border-light-outline pt-gutter-sm">
          <span className="font-body text-body-sm text-muted-text">Phone</span>
          <span className="font-title text-title-sm tabular-nums text-main-text">
            {user.phone || '—'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-gutter-md border-t border-light-outline pt-gutter-sm">
          <span className="font-body text-body-sm text-muted-text">Verification Status</span>
          <span className="font-title text-title-sm text-main-text">
            {sp ? statusLabel(sp.verificationStatus) : '—'}
          </span>
        </div>
        {sp?.rejectionReason && (
          <p className="border-t border-light-outline pt-gutter-sm font-body text-body-sm text-muted-text">
            Reason: {sp.rejectionReason}
          </p>
        )}
      </section>

      {/* Support & legal links — Stitch 08, expandable to the existing text */}
      <section className="flex flex-col gap-gutter-sm" aria-label="Support and legal">
        {infoRows.map((row) => {
          const open = openSection === row.id;
          return (
            <div
              key={row.id}
              className="rounded-lg bg-light-surface shadow-[0_4px_14px_rgba(0,0,0,0.05)]"
            >
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenSection(open ? null : row.id)}
                className="flex w-full items-center justify-between p-gutter-lg text-left"
              >
                <span className="flex items-center gap-gutter-md">
                  <MaterialSymbol name={row.icon} size={20} className="text-main-text" />
                  <span className="font-title text-title-sm text-main-text">{row.label}</span>
                </span>
                <MaterialSymbol
                  name="chevron_right"
                  size={18}
                  className={cn(
                    'text-muted-text transition-transform duration-state-change',
                    open && 'rotate-90',
                  )}
                />
              </button>
              {open && (
                <div className="space-y-2 border-t border-light-outline px-gutter-lg py-gutter-md">
                  {row.body.map((p) => (
                    <p key={p.slice(0, 24)} className="font-body text-body-sm text-muted-text">
                      {p}
                    </p>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/', { replace: true });
          }}
          className="mt-2 flex w-full items-center justify-between rounded-lg bg-light-grey p-gutter-lg text-left"
        >
          <span className="flex items-center gap-gutter-md">
            <MaterialSymbol name="logout" size={20} className="text-main-text" />
            <span className="font-title text-title-sm text-main-text">Logout</span>
          </span>
          <MaterialSymbol name="chevron_right" size={18} className="text-muted-text" />
        </button>
      </section>

      {/* Edit profile — kept below the link rows, restyled to project tokens */}
      <section aria-label="Edit profile" className="flex flex-col gap-gutter-md">
        <h2 className="font-title text-title-md text-main-text">Edit profile</h2>
        <form onSubmit={submit} className="flex flex-col gap-gutter-md">
          {error && (
            <Alert variant="error" title="Could not update your profile">
              {error}
            </Alert>
          )}
          {message && <Alert variant="info">{message}</Alert>}
          <div className="grid gap-gutter-md sm:grid-cols-2">
            <div className="flex flex-col gap-gutter-sm">
              <Label htmlFor="fullName" className="font-label text-label-md text-main-text">
                Full name
              </Label>
              <Input
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-gutter-sm">
              <Label htmlFor="phone" className="font-label text-label-md text-main-text">
                Mobile number
              </Label>
              <Input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
          {user.role === 'STUDENT' && (
            <div className="grid gap-gutter-md sm:grid-cols-2">
              <div className="flex flex-col gap-gutter-sm">
                <Label htmlFor="vehicleNumber" className="font-label text-label-md text-main-text">
                  Vehicle number
                </Label>
                <Input
                  id="vehicleNumber"
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="flex flex-col gap-gutter-sm">
                <Label htmlFor="department" className="font-label text-label-md text-main-text">
                  Department
                </Label>
                <Input
                  id="department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-[52px] w-full items-center justify-center rounded-md bg-charcoal px-6 py-3.5 font-label text-label-lg text-on-charcoal shadow-[0_10px_24px_rgba(48,48,48,0.18)] transition-colors duration-state-change disabled:opacity-50"
          >
            {busy ? 'Saving…' : 'Save changes'}
          </button>
        </form>
      </section>
    </div>
  );
}
