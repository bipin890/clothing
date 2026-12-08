import { CheckCircle2, Printer } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCurrency, formatDateTime } from '../lib/format';

export function OrderConfirmationPage() {
  const { lastOrderConfirmation, settings, navigate } = useStore();
  const currency = settings?.currencySymbol ?? 'NPR ';

  if (!lastOrderConfirmation) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-editorial text-3xl text-[#111111]">Order Confirmation</h1>
        <p className="text-sm text-[#6B6B66]">
          Already placed an order? Use our order tracker with your order number and phone number.
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/track-order')}
            className="px-6 py-3 bg-[#111111] text-white text-xs font-medium uppercase tracking-wider"
          >
            Track Order
          </button>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-6 py-3 border border-[#111111] text-[#111111] text-xs font-medium uppercase tracking-wider"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    );
  }

  const { order, items } = lastOrderConfirmation;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-12">
      <div className="bg-white border border-[#E5E4DF] p-6 sm:p-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#E5E4DF] pb-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-emerald-700 text-xs font-medium">
              <CheckCircle2 className="w-4 h-4" />
              <span>Order Confirmed</span>
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl text-[#111111]">
              Thank you, {order.customerName}
            </h1>
            <p className="text-sm text-[#6B6B66]">
              Order Number:{' '}
              <span className="font-mono font-semibold text-[#111111]">{order.orderNumber}</span>
              {' · '}
              <span>{formatDateTime(order.createdAt)}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex items-center gap-2 px-4 py-2 border border-[#D4D2CA] text-xs font-medium text-[#111111] hover:border-[#111111]"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Receipt</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
          <div className="space-y-1">
            <div className="text-xs uppercase tracking-wider text-[#6B6B66]">
              Delivery Destination
            </div>
            <p className="font-medium text-[#111111]">{order.customerName}</p>
            <p className="text-[#52524E] tabular-nums">{order.phone}</p>
            <p className="text-[#52524E]">
              {order.fullAddress}, Ward {order.wardNumber}, {order.municipality},{' '}
              {order.district}, {order.province}
            </p>
            {order.orderNotes && (
              <p className="text-xs text-[#6B6B66] pt-1">Note: {order.orderNotes}</p>
            )}
          </div>

          <div className="space-y-1">
            <div className="text-xs uppercase tracking-wider text-[#6B6B66]">
              Payment & Status
            </div>
            <p className="font-medium text-[#111111]">{order.paymentMethod}</p>
            <p className="text-[#52524E]">
              Payment Status: <span className="font-medium">Unpaid (Collect on Delivery)</span>
            </p>
            <p className="text-[#52524E]">
              Fulfillment Status: <span className="font-medium">{order.status}</span>
            </p>
          </div>
        </div>

        <div className="border-t border-[#E5E4DF] pt-6">
          <h2 className="text-xs uppercase tracking-wider text-[#6B6B66] mb-4">
            Items Ordered
          </h2>
          <div className="divide-y divide-[#ECEAE4]">
            {items.map((item, idx) => (
              <div key={idx} className="py-3 flex justify-between gap-4 text-sm">
                <div>
                  <div className="font-medium text-[#111111]">{item.productNameSnapshot}</div>
                  <div className="text-xs text-[#6B6B66]">
                    Size {item.sizeSnapshot} · {item.colorSnapshot} · Qty {item.quantity} ×{' '}
                    {formatCurrency(item.unitPriceSnapshot, currency)}
                  </div>
                </div>
                <div className="font-medium tabular-nums text-[#111111]">
                  {formatCurrency(item.lineTotal, currency)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-[#E5E4DF] pt-5 space-y-2 text-sm">
          <div className="flex justify-between text-[#52524E]">
            <span>Subtotal</span>
            <span className="tabular-nums">{formatCurrency(order.subtotal, currency)}</span>
          </div>
          <div className="flex justify-between text-[#52524E]">
            <span>Delivery Charge</span>
            <span className="tabular-nums">
              {Number(order.deliveryCharge) === 0
                ? 'Complimentary'
                : formatCurrency(order.deliveryCharge, currency)}
            </span>
          </div>
          <div className="flex justify-between text-base font-semibold text-[#111111] pt-2 border-t border-[#ECEAE4]">
            <span>Total Due on Delivery</span>
            <span className="tabular-nums">{formatCurrency(order.grandTotal, currency)}</span>
          </div>
        </div>

        <div className="no-print pt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => navigate(`/track-order?order=${encodeURIComponent(order.orderNumber)}`)}
            className="px-6 py-3 bg-[#111111] text-white text-xs font-medium uppercase tracking-wider hover:bg-[#2A2A28]"
          >
            Track Live Status
          </button>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-6 py-3 border border-[#111111] text-[#111111] text-xs font-medium uppercase tracking-wider hover:bg-[#F3F2EE]"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    </div>
  );
}
