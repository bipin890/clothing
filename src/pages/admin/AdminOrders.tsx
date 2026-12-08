import { useCallback, useEffect, useState } from 'react';
import { Printer, Search, X } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useStore } from '../../context/StoreContext';
import { formatCurrency, formatDateTime, getStatusBadgeClasses } from '../../lib/format';
import { Order } from '../../types/store';

const ALL_STATUSES = [
  'New',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Returned',
];

export function AdminOrders() {
  const { apiFetch, staffRole, staffPermissions } = useAdminAuth();
  const { settings } = useStore();
  const currency = settings?.currencySymbol ?? 'NPR ';

  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const [nextStatus, setNextStatus] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [paymentCollected, setPaymentCollected] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (search.trim()) params.set('q', search.trim());
      const res = await apiFetch(`/api/admin/orders?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch, statusFilter, search]);

  useEffect(() => {
    const t = setTimeout(loadOrders, 150);
    return () => clearTimeout(t);
  }, [loadOrders]);

  const openOrder = (order: Order) => {
    setSelectedOrder(order);
    setNextStatus(order.status);
    setInternalNotes(order.internalNotes || '');
    setPaymentCollected(order.paymentStatus === 'COLLECTED');
    setError(null);
  };

  const allowedStatuses =
    staffRole === 'OWNER' || staffRole === 'ADMIN'
      ? ALL_STATUSES
      : staffPermissions?.allowedOrderStatuses || [];

  const handleSaveOrder = async () => {
    if (!selectedOrder) return;
    setSaving(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/admin/orders/${selectedOrder.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          internalNotes,
          paymentCollected: nextStatus === 'Delivered' ? paymentCollected : false,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not update order.');
        return;
      }
      await loadOrders();
      setSelectedOrder(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900">Orders & COD Fulfillment</h2>
          <p className="text-xs text-neutral-500">
            Cancellations and returns automatically restore reserved stock.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order #, phone, name..."
              className="w-full bg-white border border-neutral-300 pl-8 pr-3 py-2 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-white border border-neutral-300 px-3 py-2 text-xs"
          >
            <option value="All">All Statuses</option>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="no-print bg-white border border-neutral-200 overflow-x-auto">
        {loading ? (
          <div className="p-8 text-xs text-neutral-500">Loading orders...</div>
        ) : orders.length === 0 ? (
          <div className="p-10 text-center text-xs text-neutral-500">No orders found.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-500">
              <tr>
                <th className="py-3 px-4 font-medium">Order #</th>
                <th className="py-3 px-4 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Delivery Address</th>
                <th className="py-3 px-4 font-medium">COD Payment</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Total</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-neutral-50">
                  <td className="py-3 px-4">
                    <div className="font-mono font-medium text-neutral-900">{o.orderNumber}</div>
                    <div className="text-[11px] text-neutral-500">
                      {formatDateTime(o.createdAt)}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-neutral-900">{o.customerName}</div>
                    <div className="text-[11px] text-neutral-500 tabular-nums">{o.phone}</div>
                  </td>
                  <td className="py-3 px-4 text-neutral-600 max-w-xs truncate">
                    {o.municipality}-{o.wardNumber}, {o.district}, {o.province}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={
                        o.paymentStatus === 'COLLECTED'
                          ? 'text-emerald-700 font-medium'
                          : 'text-amber-700'
                      }
                    >
                      {o.paymentStatus === 'COLLECTED' ? 'Cash Collected' : 'Unpaid (COD)'}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-block px-2 py-0.5 border text-[11px] ${getStatusBadgeClasses(
                        o.status
                      )}`}
                    >
                      {o.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-medium tabular-nums">
                    {formatCurrency(o.grandTotal, currency)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => openOrder(o)}
                      className="px-3 py-1.5 border border-neutral-300 hover:border-neutral-900 text-xs font-medium"
                    >
                      Inspect / Invoice
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Order Detail + Printable Invoice Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-3xl border border-neutral-200 p-6 sm:p-8 space-y-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-neutral-200 pb-4">
              <div>
                <div className="text-xs uppercase tracking-wider text-neutral-500">
                  {settings?.storeName || 'ATELIER VERA'} · Order Invoice
                </div>
                <h3 className="font-mono text-xl font-semibold text-neutral-900 mt-0.5">
                  {selectedOrder.orderNumber}
                </h3>
                <p className="text-xs text-neutral-500">
                  Placed {formatDateTime(selectedOrder.createdAt)}
                </p>
              </div>
              <div className="no-print flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-neutral-300 text-xs font-medium hover:border-neutral-900"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Invoice</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="p-1.5 text-neutral-500 hover:text-neutral-900"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {error && (
              <div className="no-print p-3 bg-red-50 border border-red-200 text-xs text-red-800">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
              <div className="space-y-1">
                <div className="font-semibold text-neutral-900">Recipient & Delivery</div>
                <div>{selectedOrder.customerName}</div>
                <div className="tabular-nums">{selectedOrder.phone}</div>
                {selectedOrder.email && <div>{selectedOrder.email}</div>}
                <div className="text-neutral-600">
                  {selectedOrder.fullAddress}, Ward {selectedOrder.wardNumber},{' '}
                  {selectedOrder.municipality}, {selectedOrder.district},{' '}
                  {selectedOrder.province}
                </div>
                {selectedOrder.orderNotes && (
                  <div className="text-neutral-500 pt-1">
                    Customer note: {selectedOrder.orderNotes}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <div className="font-semibold text-neutral-900">Payment Summary</div>
                <div>Method: {selectedOrder.paymentMethod}</div>
                <div>
                  Payment Status:{' '}
                  <span className="font-medium">
                    {selectedOrder.paymentStatus === 'COLLECTED'
                      ? 'Collected on Delivery'
                      : 'Unpaid (Due on Delivery)'}
                  </span>
                </div>
                <div>Current Status: {selectedOrder.status}</div>
              </div>
            </div>

            <div>
              <table className="w-full text-left text-xs border-t border-b border-neutral-200">
                <thead className="bg-neutral-50 text-neutral-500">
                  <tr>
                    <th className="py-2 px-3 font-medium">Item</th>
                    <th className="py-2 px-3 font-medium">Variant</th>
                    <th className="py-2 px-3 font-medium text-right">Unit</th>
                    <th className="py-2 px-3 font-medium text-right">Qty</th>
                    <th className="py-2 px-3 font-medium text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {(selectedOrder.items || []).map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-neutral-900">
                          {item.productNameSnapshot}
                        </div>
                        <div className="font-mono text-[11px] text-neutral-500">
                          {item.skuSnapshot}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        {item.sizeSnapshot} · {item.colorSnapshot}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {formatCurrency(item.unitPriceSnapshot, currency)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums">{item.quantity}</td>
                      <td className="py-2.5 px-3 text-right font-medium tabular-nums">
                        {formatCurrency(item.lineTotal, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-3 flex flex-col items-end space-y-1 text-xs tabular-nums">
                <div>Subtotal: {formatCurrency(selectedOrder.subtotal, currency)}</div>
                <div>Delivery: {formatCurrency(selectedOrder.deliveryCharge, currency)}</div>
                <div className="text-sm font-semibold text-neutral-900">
                  Grand Total: {formatCurrency(selectedOrder.grandTotal, currency)}
                </div>
              </div>
            </div>

            {/* Admin Status Controls */}
            <div className="no-print border-t border-neutral-200 pt-5 space-y-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-700">
                Fulfillment Controls
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Update Order Status
                  </label>
                  <select
                    value={nextStatus}
                    onChange={(e) => {
                      setNextStatus(e.target.value);
                      if (e.target.value !== 'Delivered') setPaymentCollected(false);
                    }}
                    className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
                  >
                    {ALL_STATUSES.map((s) => {
                      const allowed =
                        s === selectedOrder.status || allowedStatuses.includes(s);
                      return (
                        <option key={s} value={s} disabled={!allowed}>
                          {s} {!allowed ? '(Not permitted)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={nextStatus !== 'Delivered'}
                      checked={paymentCollected}
                      onChange={(e) => setPaymentCollected(e.target.checked)}
                    />
                    <span className={nextStatus !== 'Delivered' ? 'text-neutral-400' : ''}>
                      Confirm COD cash collected on delivery
                    </span>
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Internal Order Notes
                  </label>
                  <textarea
                    rows={2}
                    value={internalNotes}
                    onChange={(e) => setInternalNotes(e.target.value)}
                    placeholder="Courier tracking reference, call confirmation notes..."
                    className="w-full border border-neutral-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="px-4 py-2 border border-neutral-300 text-xs font-medium"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveOrder}
                  className="px-5 py-2 bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-800"
                >
                  {saving ? 'Saving...' : 'Save Order Update'}
                </button>
              </div>
            </div>

            {/* Order History */}
            {(selectedOrder.history || []).length > 0 && (
              <div className="no-print border-t border-neutral-200 pt-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-700 mb-2">
                  Status History
                </h4>
                <div className="space-y-2 text-xs">
                  {selectedOrder.history!.map((h) => (
                    <div key={h.id} className="flex justify-between gap-4 text-neutral-600">
                      <div>
                        <span className="font-medium text-neutral-900">{h.newStatus}</span>
                        {' · '}
                        <span>{h.changedByName}</span>
                        {h.note && <span> — {h.note}</span>}
                      </div>
                      <span className="tabular-nums shrink-0">{formatDateTime(h.createdAt)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
