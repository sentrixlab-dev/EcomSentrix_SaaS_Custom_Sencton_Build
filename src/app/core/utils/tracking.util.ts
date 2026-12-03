import { OrderItem, OrderStatus, PaymentMethod, PaymentStatus, normalizeBdPhone } from '../models/saas.models';

export function trackingDocIdForOrderNumber(orderNumber: string): string {
  const safe = orderNumber
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '_');
  return `tr_${safe}`.slice(0, 64);
}

export interface PublicTrackingBuildInput {
  tenantId: string;
  ownerUid: string;
  staffUids?: string[];
  orderId: string;
  orderNumber: string;
  customerPhone?: string;
  orderStatus: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  deliveryZone?: 'INSIDE_DHAKA' | 'OUTSIDE_DHAKA';
  courierName?: string;
  trackingCode?: string;
  items: OrderItem[];
  subtotalSaleSnapshot: number;
  deliveryCharge: number;
  discount?: number;
  advancePaid?: number;
  grandTotal: number;
  createdAt: unknown;
  updatedAt: unknown;
}

export function buildPublicTrackingPayload(input: PublicTrackingBuildInput): Record<string, unknown> {
  const cleanOrderNum = input.orderNumber.trim().toUpperCase().slice(0, 40);
  const trackingId = trackingDocIdForOrderNumber(cleanOrderNum);
  const cleanPhone = normalizeBdPhone(input.customerPhone || '');
  const phoneLast4 = cleanPhone.length >= 4 ? cleanPhone.slice(-4) : '';
  const itemsCount = Math.max(
    1,
    Math.min(100, input.items.reduce((sum, it) => sum + Math.max(1, Number(it.qty || 1)), 0)),
  );
  const itemsSummary = input.items
    .map((it) => `${(it.name || 'Product').trim()}${it.variantLabel ? ` (${it.variantLabel})` : ''} ×${Math.max(1, Number(it.qty || 1))}`)
    .join(', ')
    .slice(0, 300);

  return {
    id: trackingId,
    tenantId: input.tenantId,
    ownerUid: input.ownerUid,
    staffUids: input.staffUids?.length ? input.staffUids.slice(0, 10) : [input.ownerUid],
    orderId: input.orderId,
    orderNumber: cleanOrderNum,
    ...(phoneLast4 ? { phoneLast4 } : {}),
    orderStatus: input.orderStatus,
    paymentMethod: input.paymentMethod,
    paymentStatus: input.paymentStatus,
    deliveryZone: input.deliveryZone ?? 'INSIDE_DHAKA',
    ...(input.courierName?.trim() ? { courierName: input.courierName.trim().slice(0, 48) } : {}),
    ...(input.trackingCode?.trim() ? { trackingCode: input.trackingCode.trim().slice(0, 80) } : {}),
    itemsCount,
    ...(itemsSummary ? { itemsSummary } : {}),
    subtotalSaleSnapshot: Math.max(0, Number(input.subtotalSaleSnapshot || 0)),
    deliveryCharge: Math.max(0, Number(input.deliveryCharge || 0)),
    discount: Math.max(0, Number(input.discount || 0)),
    advancePaid: Math.max(0, Number(input.advancePaid || 0)),
    grandTotal: Math.max(0, Number(input.grandTotal || 0)),
    createdAt: input.createdAt,
    updatedAt: input.updatedAt,
  };
}
