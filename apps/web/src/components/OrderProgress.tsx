import type { OrderStatus, StatusHistoryEntry } from '../lib/types';
import { statusLabel } from '../lib/format';
import { MaterialSymbol } from './MaterialSymbol';
import { cn } from './ui/utils';

/**
 * Vertical 5-step order progress — Stitch 06, rebuilt as React.
 * Every time shown comes from the REAL backend statusHistory; a step with
 * no recorded time shows only its description — times are never invented.
 *
 * Pipeline: Order placed → Admin reviewing → Accepted → Delivery in
 * progress → Completed. REJECTED / CANCELLED are terminal: the steps
 * reached so far show as completed, then a final row states the real
 * outcome (with the backend reason when one was recorded).
 */

// Where each backend status sits on the 5-stage pipeline. Payment states
// map to the stage the order is actually in (placed / reviewing).
const STAGE_INDEX: Record<OrderStatus, number> = {
  ORDER_PLACED: 0,
  PAYMENT_PENDING: 0,
  PAYMENT_CONFIRMED: 1,
  PAYMENT_FAILED: 0,
  ADMIN_REVIEWING: 1,
  ACCEPTED: 2,
  DELIVERY_IN_PROGRESS: 3,
  COMPLETED: 4,
  REJECTED: -1,
  CANCELLED: -1,
};

/** Stage index for a status (-1 for a terminal REJECTED / CANCELLED order). */
export function orderStageIndex(status: OrderStatus): number {
  return STAGE_INDEX[status] ?? 0;
}

function formatStepTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * First recorded time (from statusHistory) at which the order entered any
 * of the given statuses, or null when the backend never recorded it.
 */
function timeFor(history: StatusHistoryEntry[], statuses: OrderStatus[]): string | null {
  const entry = history.find((h) => statuses.includes(h.toStatus as OrderStatus));
  return entry ? formatStepTime(entry.createdAt) : null;
}

interface StepDef {
  title: string;
  /** Description shown when the step has no recorded time. */
  description: string;
  /** Statuses whose first history entry supplies this step's time. */
  timeStatuses: OrderStatus[];
}

function stepDefs(locationName: string): StepDef[] {
  return [
    {
      title: 'Order Placed',
      description: 'Request logged',
      timeStatuses: ['ORDER_PLACED', 'PAYMENT_PENDING'],
    },
    {
      title: 'Admin Reviewing',
      description: 'Campus ID verified',
      timeStatuses: ['ADMIN_REVIEWING', 'PAYMENT_CONFIRMED'],
    },
    {
      title: 'Accepted',
      description: 'Fuel sealed in canister',
      timeStatuses: ['ACCEPTED'],
    },
    {
      title: 'Delivery in Progress',
      description: `Rider heading to ${locationName}`,
      timeStatuses: ['DELIVERY_IN_PROGRESS'],
    },
    {
      title: 'Completed',
      description: 'Handover at campus gate',
      timeStatuses: ['COMPLETED'],
    },
  ];
}

export function OrderProgress({
  status,
  statusHistory,
  locationName,
}: {
  status: OrderStatus;
  statusHistory: StatusHistoryEntry[];
  locationName: string;
}) {
  const stage = orderStageIndex(status);
  const terminal = stage < 0;
  const steps = stepDefs(locationName);

  // For a terminal order, the furthest stage the backend actually recorded.
  const reachedStage = terminal
    ? Math.max(
        0,
        ...statusHistory.map((h) => STAGE_INDEX[h.toStatus as OrderStatus] ?? -1),
      )
    : stage;

  // The order is fully delivered: every step is done, none is "active".
  const fullyDone = !terminal && stage === steps.length - 1;

  const terminalEntry = terminal
    ? [...statusHistory].reverse().find((h) => h.toStatus === status)
    : undefined;
  const terminalReason = terminalEntry?.note?.trim() || null;

  const shownSteps = terminal ? steps.slice(0, reachedStage + 1) : steps;

  return (
    <ol className="flex flex-col">
      {shownSteps.map((step, i) => {
        const done = terminal || fullyDone || i < stage;
        const active = !terminal && !fullyDone && i === stage;
        const time = timeFor(statusHistory, step.timeStatuses);
        const sub = time ? `${time} • ${step.description}` : step.description;
        // The last shown step has no connector below it — except on a
        // terminal order, where a connector leads into the outcome row.
        const isLast = !terminal && i === steps.length - 1;
        // Connector below this step: charcoal once passed, cyan-blue on the
        // step immediately before the active one, light-surface otherwise.
        // A terminal order has no active step, so its connectors stay charcoal.
        const connectorClass = terminal
          ? 'bg-charcoal'
          : i === stage - 1
            ? 'bg-cyan-blue'
            : i < stage
              ? 'bg-charcoal'
              : 'bg-light-surface';
        return (
          <li key={step.title} className="relative flex items-start gap-gutter-md pb-4 last:pb-0">
            {!isLast && (
              <span
                aria-hidden="true"
                className={cn('absolute bottom-0 left-3 top-6 w-0.5', connectorClass)}
              />
            )}
            <span
              className={cn(
                'z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full',
                done && 'bg-charcoal text-on-charcoal',
                active &&
                  'bg-cyan-blue text-on-charcoal shadow-[0_0_0_4px_rgba(18,174,235,0.18)]',
                !done && !active && 'bg-light-surface text-muted-text',
              )}
            >
              {done ? (
                <MaterialSymbol name="check" size={14} />
              ) : active ? (
                <MaterialSymbol name="two_wheeler" size={14} />
              ) : (
                <span className="h-2 w-2 rounded-full bg-muted-text" />
              )}
            </span>
            <div className="flex flex-col">
              <span
                className={cn(
                  'font-title text-title-sm',
                  done || active ? 'text-main-text' : 'text-muted-text',
                )}
              >
                {step.title}
              </span>
              <span className="font-body text-body-sm tabular-nums text-muted-text">{sub}</span>
            </div>
          </li>
        );
      })}
      {terminal && (
        <li className="relative flex items-start gap-gutter-md">
          <span className="z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-light-surface text-muted-text">
            <MaterialSymbol name="close" size={14} />
          </span>
          <div className="flex flex-col">
            <span className="font-title text-title-sm text-main-text">
              {statusLabel(status)}
            </span>
            <span className="font-body text-body-sm text-muted-text">
              {terminalReason ??
                `This order was ${statusLabel(status).toLowerCase()} — no further progress.`}
            </span>
          </div>
        </li>
      )}
    </ol>
  );
}
