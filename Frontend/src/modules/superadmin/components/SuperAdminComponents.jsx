import React from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import StatusBadge from '../../../components/common/StatusBadge';

const LABEL_MAP = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  TRIAL: 'Pending',
  PAST_DUE: 'Pending',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
  SUPERSEDED: 'Inactive',
  BLOCKED: 'Cancelled',
};

export function BackendStatusBadge({ status }) {
  const normalized = String(status || '').toUpperCase();
  const mapped = LABEL_MAP[normalized] || status || 'Unknown';
  return <StatusBadge status={normalized || mapped} />;
}

export function PageLoadingState({ label = 'Loading platform data...' }) {
  return (
    <div className="bg-white border border-[#E6E0D4] rounded-xl p-12 flex flex-col items-center justify-center gap-3 text-[#6B655C]">
      <Loader2 className="w-6 h-6 animate-spin text-[#B6914F]" />
      <span className="text-xs font-medium uppercase tracking-wider">{label}</span>
    </div>
  );
}

export function PageErrorState({ message, onRetry }) {
  return (
    <div className="bg-white border border-red-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
        <div>
          <h3 className="text-sm font-semibold text-red-900">Unable to load data</h3>
          <p className="text-xs text-red-700 mt-0.5">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-900 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}

export function formatCurrencyINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

export function formatIsoDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatIsoDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function computeMonthlyValue(amount, billingCycle) {
  const num = Number(amount || 0);
  const cycle = String(billingCycle || 'MONTHLY').toUpperCase();
  if (cycle === 'YEARLY') return Math.round(num / 12);
  if (cycle === 'QUARTERLY') return Math.round(num / 3);
  return num;
}
