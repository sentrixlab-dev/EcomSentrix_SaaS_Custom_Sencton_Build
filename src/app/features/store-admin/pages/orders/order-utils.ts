import {
  PixelIsolateEvent,
  StoreOrder,
  normalizePixelState,
} from '../../../../core/models/saas.models';

export interface FormattedOrderDateTime {
  date: string;
  time: string;
  full: string;
}

export interface LivePixelBadge {
  label: string;
  labelBn: string;
  toneClass: string;
}

export function parseOrderDate(raw: unknown): Date | null {
  if (!raw) return null;
  if (raw instanceof Date) {
    return Number.isNaN(raw.getTime()) ? null : raw;
  }
  if (typeof raw === 'number') {
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof raw === 'string') {
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof raw === 'object') {
    const rec = raw as {
      toDate?: () => Date;
      seconds?: number;
      _seconds?: number;
    };
    if (typeof rec.toDate === 'function') {
      const d = rec.toDate();
      return Number.isNaN(d.getTime()) ? null : d;
    }
    const secs = typeof rec.seconds === 'number' ? rec.seconds : rec._seconds;
    if (typeof secs === 'number') {
      const d = new Date(secs * 1000);
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }
  return null;
}

export function formatOrderDateTime(raw: unknown): FormattedOrderDateTime {
  const dt = parseOrderDate(raw);
  if (!dt) {
    return { date: '—', time: '', full: '—' };
  }
  const date = dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const time = dt.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return { date, time, full: `${date}, ${time}` };
}

export function digitsOnlyPhone(raw: string | undefined): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  if (digits.startsWith('8801') && digits.length === 13) {
    return digits.slice(2);
  }
  return digits;
}

export function whatsappUrlForBdPhone(raw: string | undefined): string {
  const clean = digitsOnlyPhone(raw);
  if (!clean) return 'https://wa.me/';
  return clean.startsWith('88') ? `https://wa.me/${clean}` : `https://wa.me/88${clean}`;
}

export function netCodDue(order: Pick<StoreOrder, 'grandTotal' | 'advancePaid'>): number {
  const total = Math.max(0, Number(order.grandTotal) || 0);
  const advance = Math.max(0, Number(order.advancePaid) || 0);
  return Math.max(0, total - advance);
}

export function resolveLivePixelBadge(
  order: StoreOrder,
  isPixelIsolateEnabled: boolean,
  eventsByOrderId: Map<string, PixelIsolateEvent>,
): LivePixelBadge | null {
  if (!isPixelIsolateEnabled) {
    return null;
  }
  const matched = eventsByOrderId.get(order.id);
  if (matched) {
    const state = normalizePixelState(matched.status);
    switch (state) {
      case 'sent':
        return {
          label: 'Pixel Sent',
          labelBn: 'পিক্সেল পাঠানো হয়েছে',
          toneClass: 'text-emerald-700',
        };
      case 'queued':
      case 'sending':
        return {
          label: 'Pixel Queued',
          labelBn: 'পিক্সেল কিউতে',
          toneClass: 'text-blue-700',
        };
      case 'suppressed':
        return {
          label: 'Pixel Suppressed',
          labelBn: 'পিক্সেল সাপ্রেসড',
          toneClass: 'text-zinc-500',
        };
      case 'retryable_failed':
        return {
          label: 'Pixel Retrying',
          labelBn: 'পিক্সেল রিট্রাই',
          toneClass: 'text-amber-700',
        };
      case 'permanent_failed':
        return {
          label: 'Pixel Failed',
          labelBn: 'পিক্সেল ব্যর্থ',
          toneClass: 'text-red-600',
        };
      case 'held':
      default:
        return {
          label: 'Pixel Held',
          labelBn: 'পিক্সেল হোল্ড',
          toneClass: 'text-amber-700',
        };
    }
  }

  if (order.orderStatus === 'CANCELLED' || order.orderStatus === 'RETURN') {
    return {
      label: 'Pixel Suppressed',
      labelBn: 'পিক্সেল সাপ্রেসড',
      toneClass: 'text-zinc-500',
    };
  }
  return {
    label: 'Pixel Held',
    labelBn: 'পিক্সেল হোল্ড',
    toneClass: 'text-amber-700',
  };
}
