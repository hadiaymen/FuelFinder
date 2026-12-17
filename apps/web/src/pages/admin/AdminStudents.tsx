import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../../lib/api';
import type { AdminStudent } from '../../lib/types';
import { formatDate } from '../../lib/format';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';
import { Alert, EmptyState, LoadingState } from '../../components/ui/feedback';
import { Badge } from '../../components/ui/badge';
import { cn } from '../../components/ui/utils';

const FILTERS = [
  { id: '', label: 'All students' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'APPROVED', label: 'Approved' },
  { id: 'REJECTED', label: 'Rejected' },
] as const;

export function AdminStudents() {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get('status') ?? '';
  const [students, setStudents] = useState<AdminStudent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.adminStudents(status || undefined);
      setStudents(list);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load students.');
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void load();
  }, [load]);

  const verify = async (id: string, next: 'APPROVED' | 'REJECTED') => {
    setBusyId(id);
    setActionError(null);
    try {
      const { student } = await api.adminVerifyStudent(id, { status: next });
      setStudents((list) =>
        list.map((s) => (s.id === id ? { ...s, verificationStatus: student.verificationStatus } : s)),
      );
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not update the student.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1 rounded-xl border border-light-outline bg-light-surface p-1">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setSearchParams(f.id ? { status: f.id } : {}, { replace: true })}
            className={cn(
              'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
              status === f.id
                ? 'bg-charcoal text-on-charcoal'
                : 'text-charcoal/80 hover:bg-light-surface-subtle',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {actionError && (
        <Alert variant="error" title="Action failed">
          {actionError}
        </Alert>
      )}

      {loading ? (
        <LoadingState label="Loading students…" />
      ) : error ? (
        <Alert variant="error" title="Could not load students">
          {error}
        </Alert>
      ) : students.length === 0 ? (
        <EmptyState title="No students in this view" description="Student registrations will appear here." />
      ) : (
        <div className="space-y-3">
          {students.map((s) => (
            <Card key={s.id}>
              <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{s.user?.fullName ?? 'Unknown'}</span>
                    <Badge
                      variant={
                        s.verificationStatus === 'APPROVED'
                          ? 'default'
                          : s.verificationStatus === 'REJECTED'
                            ? 'destructive'
                            : 'warning'
                      }
                    >
                      {s.verificationStatus}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-text">
                    {s.user?.phone} · {s.user?.email}
                    {s.studentIdNumber ? ` · ID ${s.studentIdNumber}` : ''}
                  </p>
                  <p className="text-xs text-muted-text">
                    {s.department ?? 'No department'} · {s.yearOfStudy ?? '—'} ·{' '}
                    {s.vehicleNumber ?? 'No vehicle'} · Registered {formatDate(s.createdAt)}
                  </p>
                  {s.verificationStatus === 'REJECTED' && s.rejectionReason && (
                    <p className="text-sm text-brand-brick">Reason: {s.rejectionReason}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  {s.verificationStatus !== 'APPROVED' && (
                    <Button
                      size="sm"
                      disabled={busyId === s.id}
                      onClick={() => void verify(s.id, 'APPROVED')}
                    >
                      Approve
                    </Button>
                  )}
                  {s.verificationStatus !== 'REJECTED' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === s.id}
                      onClick={() => void verify(s.id, 'REJECTED')}
                    >
                      Reject
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
