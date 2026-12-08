import { useState } from 'react';
import { Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCurrency, formatDateTime, getStatusBadgeClasses } from '../lib/format';
import { Order, OrderItem, OrderStatusHistoryEntry } from '../types/store';

export function TrackOrderPage() {
  const { settings } = useStore();
  const currency = settings?.currencySymbol ?? 'NPR ';

  const initialOrderNum = new URLSearchParams(window.location.search).get('order') || '';
  const [orderNumber, setOrderNumber] = useState(initialOrderNum);
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    order: Order;
    items: OrderItem[];
    history: OrderStatusHistoryEntry[];
  } | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber, phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResult(null);
        setError(data.error || 'Unable to verify order.');
        return;
      }
      setResult(data);
    } catch {
      setError('Unable to look up order status right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-12 space-y-10">
      <div className="border-b border-[#E5E4DF] pb-6">
        <h1 className="font-editorial text-4xl text-[#111111]">Track Your Order</h1>
        <p className="text-sm text-[#6B6B66] mt-2">
          Enter your order number and the phone number used at checkout to verify and view live
          fulfillment updates.
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        className="bg-white border border-[#E5E4DF] p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
      >
        <div>
          <label className="block text-xs font-medium text-[#111111] mb-1.5">
            Order Number
          </label>
          <input
            type="text"
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="AV-2026-123456"
            className="w-full border border-[#D4D2CA] px-3.5 py-2.5 text-sm font-mono uppercase focus:outline-none focus:border-[#111111]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#111111] mb-1.5">
            Phone Number
          </label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="98XXXXXXXX"
            className="w-full border border-[#D4D2CA] px-3.5 py-2.5 text-sm tabular-nums focus:outline-none focus:border-[#111111]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="h-[42px] bg-[#111111] text-white text-xs font-medium uppercase tracking-wider hover:bg-[#2A2A28] inline-flex items-center justify-center gap-2"
        >
          <Search className="w-3.5 h-3.5" />
          <span>{loading ? 'Checking...' : 'Check Status'}</span>
        </button>
      </form>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}

      {result && (
        <div className="bg-white border border-[#E5E4DF] p-6 sm:p-8 space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#ECEAE4] pb-5">
            <div>
              <div className="font-mono text-lg font-semibold text-[#111111]">
                {result.order.orderNumber}
              </div>
              <div className="text-xs text-[#6B6B66] mt-0.5">
                Placed {formatDateTime(result.order.createdAt)} · {result.order.paymentMethod} (
                {result.order.paymentStatus === 'COLLECTED' ? 'Paid' : 'Pay on Delivery'})
              </div>
            </div>
            <span
              className={`px-3 py-1 text-xs font-medium border ${getStatusBadgeClasses(
                result.order.status
              )}`}
            >
              {result.order.status}
            </span>
          </div>

          <div>
            <h2 className="text-xs uppercase tracking-wider text-[#6B6B66] mb-3">
              Fulfillment Timeline
            </h2>
            <div className="space-y-3">
              {result.history.map((h) => (
                <div
                  key={h.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm border-b border-[#F3F2EE] pb-2.5"
                >
                  <div>
                    <span className="font-medium text-[#111111]">{h.newStatus}</span>
                    {h.note && <span className="text-[#52524E]"> — {h.note}</span>}
                  </div>
                  <span className="text-xs text-[#6B6B66] tabular-nums">
                    {formatDateTime(h.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xs uppercase tracking-wider text-[#6B6B66] mb-3">
              Garments & Total
            </h2>
            <div className="divide-y divide-[#ECEAE4]">
              {result.items.map((item) => (
                <div key={item.id} className="py-2.5 flex justify-between text-sm">
                  <span>
                    {item.productNameSnapshot} ({item.sizeSnapshot} · {item.colorSnapshot}) ×{' '}
                    {item.quantity}
                  </span>
                  <span className="tabular-nums font-medium">
                    {formatCurrency(item.lineTotal, currency)}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-between font-semibold text-sm pt-3 border-t border-[#ECEAE4] mt-2">
              <span>Grand Total</span>
              <span className="tabular-nums">
                {formatCurrency(result.order.grandTotal, currency)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
