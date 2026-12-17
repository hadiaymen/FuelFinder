import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api, ApiError } from '../../lib/api';
import type { AppSettings, TelegramLog } from '../../lib/types';
import { formatDateTime } from '../../lib/format';
import { useAuth } from '../../lib/auth';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Input, Label } from '../../components/ui/input';
import { Alert, LoadingState } from '../../components/ui/feedback';

export function AdminSettings() {
  const { user } = useAuth();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [serviceAvailable, setServiceAvailable] = useState(true);
  const [liveOps, setLiveOps] = useState(false);
  const [telegramEnabled, setTelegramEnabled] = useState(true);
  const [complianceNotes, setComplianceNotes] = useState('');
  const [telegramLogs, setTelegramLogs] = useState<TelegramLog[]>([]);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [logsLoading, setLogsLoading] = useState(true);
  const [retrying, setRetrying] = useState<string | null>(null);

  const loadTelegramLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const logs = await api.adminTelegramLogs();
      setTelegramLogs(logs);
      setLogsError(null);
    } catch (err) {
      setLogsError(
        err instanceof ApiError ? err.message : 'Could not load Telegram logs.',
      );
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTelegramLogs();
  }, [loadTelegramLogs]);

  const retryTelegram = async (orderId: string) => {
    setRetrying(orderId);
    setLogsError(null);
    try {
      await api.adminTelegramRetry(orderId);
      await loadTelegramLogs();
    } catch (err) {
      setLogsError(
        err instanceof ApiError ? err.message : 'Could not retry the Telegram notification.',
      );
    } finally {
      setRetrying(null);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const cfg = await api.publicConfig();
      if (cfg.settings) {
        setSettings(cfg.settings);
        setServiceAvailable(cfg.settings.serviceAvailable);
        setLiveOps(cfg.settings.isLiveOperationsEnabled);
        setTelegramEnabled(cfg.settings.telegramEnabled);
        setComplianceNotes(cfg.settings.complianceNotes ?? '');
      }
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const { settings: updated } = await api.adminSettings({
        serviceAvailable,
        isLiveOperationsEnabled: liveOps,
        telegramEnabled,
        complianceNotes: complianceNotes.trim() || undefined,
      });
      setSettings(updated);
      setMessage('Settings saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save settings.');
    } finally {
      setBusy(false);
    }
  };

  const isPrimary = user?.role === 'PRIMARY_ADMIN';

  if (loading) return <LoadingState label="Loading settings…" />;

  return (
    <div className="max-w-2xl space-y-6">
      {error && (
        <Alert variant="error" title="Settings error">
          {error}
        </Alert>
      )}
      {message && <Alert variant="info">{message}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>Service settings</CardTitle>
          <CardDescription>
            Current state: {settings?.serviceAvailable ? 'available' : 'paused'} ·{' '}
            {settings?.isLiveOperationsEnabled ? 'Live operations' : 'Demo mode'} ·{' '}
            {settings?.complianceVerified ? 'Compliance verified' : 'Compliance not verified'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-5">
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={serviceAvailable}
                onChange={(e) => setServiceAvailable(e.target.checked)}
                className="mt-1 size-4 accent-charcoal"
              />
              <span>
                <span className="block font-medium">Service available</span>
                <span className="block text-sm text-muted-text">
                  When off, students cannot place new orders.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={liveOps}
                onChange={(e) => setLiveOps(e.target.checked)}
                disabled={!isPrimary}
                className="mt-1 size-4 accent-charcoal"
              />
              <span>
                <span className="block font-medium">Live operations</span>
                <span className="block text-sm text-muted-text">
                  Only the Primary Administrator can enable this. In demo mode, payments
                  are simulated and no real fuel is dispensed.
                  {!isPrimary && ' (You are a collaborator admin.)'}
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={telegramEnabled}
                onChange={(e) => setTelegramEnabled(e.target.checked)}
                className="mt-1 size-4 accent-charcoal"
              />
              <span>
                <span className="block font-medium">Telegram admin notifications</span>
                <span className="block text-sm text-muted-text">
                  Notify administrators on Telegram when a new order arrives.
                </span>
              </span>
            </label>

            <div className="space-y-2">
              <Label htmlFor="complianceNotes">Compliance notes</Label>
              <Input
                id="complianceNotes"
                value={complianceNotes}
                onChange={(e) => setComplianceNotes(e.target.value)}
                placeholder="Notes about regulatory compliance"
                maxLength={400}
              />
            </div>

            <Button type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save settings'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Alert variant="warning" title="About live operations">
        Enabling live operations means real fuel deliveries and real money. Only enable
        it once licences, safety approvals and payment configuration are verified — the
        server currently runs in demo mode for that reason.
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>Telegram notifications</CardTitle>
          <CardDescription>
            The 50 most recent admin notifications sent (or attempted) to Telegram for
            new orders. A failed entry can be retried here.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => void loadTelegramLogs()} disabled={logsLoading}>
              Refresh logs
            </Button>
          </div>
          {logsError && (
            <Alert variant="error" title="Telegram logs error">
              {logsError}
            </Alert>
          )}
          {logsLoading ? (
            <LoadingState label="Loading Telegram logs…" />
          ) : telegramLogs.length === 0 ? (
            <p className="text-sm text-muted-text">No Telegram notifications yet.</p>
          ) : (
            <ol className="space-y-2">
              {telegramLogs.map((log) => (
                <li
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-light-outline px-3 py-2 text-sm"
                >
                  <span className="min-w-0">
                    <span className="font-medium">
                      {log.order?.orderCode ?? log.orderId}
                    </span>{' '}
                    <span className="text-muted-text">· {log.status}</span>
                    {log.errorMessage && (
                      <span className="block text-brand-brick">{log.errorMessage}</span>
                    )}
                    <span className="block text-xs text-muted-text">
                      {formatDateTime(log.createdAt)}
                      {log.telegramMessageId ? ` · msg ${log.telegramMessageId}` : ''}
                    </span>
                  </span>
                  {log.status !== 'SENT' && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={retrying === log.orderId}
                      onClick={() => void retryTelegram(log.orderId)}
                    >
                      {retrying === log.orderId ? 'Retrying…' : 'Retry'}
                    </Button>
                  )}
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
