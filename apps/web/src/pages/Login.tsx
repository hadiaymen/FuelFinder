import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input, Label } from '../components/ui/input';
import { Alert } from '../components/ui/feedback';

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const user = await login(identifier.trim(), password);
      if (user.role === 'PRIMARY_ADMIN' || user.role === 'COLLABORATOR_ADMIN') {
        navigate('/admin', { replace: true });
      } else if (from !== '/' && from !== '/login') {
        navigate(from, { replace: true });
      } else if (user.role === 'STUDENT') {
        navigate('/orders', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Login failed. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <Card>
        <CardHeader>
          <CardTitle className="font-serif text-2xl">Log in</CardTitle>
          <CardDescription>
            Students log in with their mobile number. Administrators use their admin
            email.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            {error && (
              <Alert variant="error" title="Could not log in">
                {error}
              </Alert>
            )}
            <div className="space-y-2">
              <Label htmlFor="identifier">Mobile number or email</Label>
              <Input
                id="identifier"
                type="text"
                autoComplete="username"
                placeholder="e.g. 9876543210"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? 'Logging in…' : 'Log in'}
            </Button>
            <p className="text-center text-sm text-brand-mocha">
              New to CampusFuel?{' '}
              <Link to="/register" className="font-medium text-brand-espresso underline">
                Create a student account
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
