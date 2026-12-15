import { useState } from 'react';
import type { FormEvent } from 'react';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input, Label } from '../components/ui/input';
import { Alert } from '../components/ui/feedback';
import { Badge } from '../components/ui/badge';
import { statusLabel } from '../lib/format';

export function Profile() {
  const { user, refresh } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [vehicleNumber, setVehicleNumber] = useState(
    user?.studentProfile?.vehicleNumber ?? '',
  );
  const [department, setDepartment] = useState(user?.studentProfile?.department ?? '');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="font-serif text-3xl font-bold">My profile</h1>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>
            Signed in as {user.email} · Role: {user.role}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-brand-mocha">Verification</span>
            <span>
              {sp ? (
                <Badge
                  variant={
                    sp.verificationStatus === 'APPROVED'
                      ? 'default'
                      : sp.verificationStatus === 'REJECTED'
                        ? 'destructive'
                        : 'warning'
                  }
                >
                  {statusLabel(sp.verificationStatus)}
                </Badge>
              ) : (
                <span className="text-brand-mocha">—</span>
              )}
            </span>
          </div>
          {sp?.rejectionReason && (
            <p className="text-brand-brick">Reason: {sp.rejectionReason}</p>
          )}
          {sp?.institution && (
            <div className="flex justify-between">
              <span className="text-brand-mocha">Institution</span>
              <span className="font-medium">{sp.institution}</span>
            </div>
          )}
          {sp?.studentIdNumber && (
            <div className="flex justify-between">
              <span className="text-brand-mocha">Student ID</span>
              <span className="font-medium">{sp.studentIdNumber}</span>
            </div>
          )}
          {sp?.yearOfStudy && (
            <div className="flex justify-between">
              <span className="text-brand-mocha">Year of study</span>
              <span className="font-medium">{sp.yearOfStudy}</span>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Edit profile</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            {error && (
              <Alert variant="error" title="Could not update your profile">
                {error}
              </Alert>
            )}
            {message && <Alert variant="info">{message}</Alert>}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full name</Label>
                <Input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Mobile number</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>
            {user.role === 'STUDENT' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="vehicleNumber">Vehicle number</Label>
                  <Input
                    id="vehicleNumber"
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="department">Department</Label>
                  <Input
                    id="department"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                  />
                </div>
              </div>
            )}
            <Button type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save changes'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
