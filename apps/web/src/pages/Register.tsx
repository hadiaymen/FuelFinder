import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { PetroLogoTile, PetroWordmark } from '../components/PetroMark';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input, Label } from '../components/ui/input';
import { Alert } from '../components/ui/feedback';

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    password: '',
    confirmPassword: '',
    collegeEmail: '',
    studentIdNumber: '',
    department: '',
    yearOfStudy: '',
    vehicleNumber: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      await register({
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        password: form.password,
        collegeEmail: form.collegeEmail.trim() || undefined,
        studentIdNumber: form.studentIdNumber.trim() || undefined,
        department: form.department.trim() || undefined,
        yearOfStudy: form.yearOfStudy.trim() || undefined,
        vehicleNumber: form.vehicleNumber.trim() || undefined,
      });
      navigate('/orders', { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Registration failed. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-lg space-y-6">
      <div className="flex flex-col items-center gap-4 pt-4">
        <PetroLogoTile size={72} />
        <PetroWordmark compact />
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="font-headline text-headline-md">Create a student account</CardTitle>
          <CardDescription>
            CUSAT School of Engineering students only. Your account needs administrator
            verification before you can place orders. PETRO does not use OTP codes —
            sign in with the password you set here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            {error && (
              <Alert variant="error" title="Could not create your account">
                {error}
              </Alert>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full name *</Label>
                <Input
                  id="fullName"
                  value={form.fullName}
                  onChange={set('fullName')}
                  placeholder="Your full name"
                  required
                  minLength={2}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Mobile number *</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={form.phone}
                  onChange={set('phone')}
                  placeholder="10-digit mobile"
                  required
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="password">Password *</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={set('password')}
                  required
                  minLength={6}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm password *</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  value={form.confirmPassword}
                  onChange={set('confirmPassword')}
                  required
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="collegeEmail">College email</Label>
                <Input
                  id="collegeEmail"
                  type="email"
                  value={form.collegeEmail}
                  onChange={set('collegeEmail')}
                  placeholder="you@cusat.ac.in"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="studentIdNumber">Student ID number</Label>
                <Input
                  id="studentIdNumber"
                  value={form.studentIdNumber}
                  onChange={set('studentIdNumber')}
                  placeholder="e.g. SOE2024001"
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="department">Department</Label>
                <Input
                  id="department"
                  value={form.department}
                  onChange={set('department')}
                  placeholder="e.g. Computer Science"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="yearOfStudy">Year of study</Label>
                <Input
                  id="yearOfStudy"
                  value={form.yearOfStudy}
                  onChange={set('yearOfStudy')}
                  placeholder="e.g. 2nd year"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="vehicleNumber">Vehicle number</Label>
              <Input
                id="vehicleNumber"
                value={form.vehicleNumber}
                onChange={set('vehicleNumber')}
                placeholder="e.g. KL07AB1234"
              />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? 'Creating account…' : 'Create account'}
            </Button>
            <p className="text-center font-body text-body-sm text-muted-text">
              Already have an account?{' '}
              <Link to="/login" className="font-medium text-main-text underline">
                Log in
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
