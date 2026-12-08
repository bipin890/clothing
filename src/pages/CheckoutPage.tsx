import { useState } from 'react';
import { Banknote, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCurrency } from '../lib/format';

const PROVINCES = [
  'Bagmati Province',
  'Koshi Province',
  'Madhesh Province',
  'Gandaki Province',
  'Lumbini Province',
  'Karnali Province',
  'Sudurpashchim Province',
];

export function CheckoutPage() {
  const {
    cart,
    subtotal,
    deliveryCharge,
    grandTotal,
    settings,
    clearCart,
    setLastOrderConfirmation,
    navigate,
  } = useStore();

  const currency = settings?.currencySymbol ?? 'NPR ';

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [province, setProvince] = useState('Bagmati Province');
  const [district, setDistrict] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [wardNumber, setWardNumber] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-editorial text-3xl text-[#111111]">No Items to Checkout</h1>
        <p className="text-sm text-[#6B6B66]">
          Add garments to your shopping bag before proceeding to Cash on Delivery checkout.
        </p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="px-7 py-3 bg-[#111111] text-white text-xs font-medium uppercase tracking-wider"
        >
          Return to Shop
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          phone,
          email: email || undefined,
          province,
          district,
          municipality,
          wardNumber,
          fullAddress,
          orderNotes: orderNotes || undefined,
          items: cart.map((c) => ({
            variantId: c.variantId,
            quantity: c.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not place order. Please review your details.');
        return;
      }

      setLastOrderConfirmation(data);
      clearCart();
      navigate('/order-confirmation');
    } catch {
      setError('Network error while placing order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-12">
      <div className="border-b border-[#E5E4DF] pb-6 mb-10">
        <p className="text-xs text-[#6B6B66] tracking-wider uppercase">
          Nationwide Fulfillment · Cash on Delivery Only
        </p>
        <h1 className="font-editorial text-4xl text-[#111111] mt-1">Delivery & Order Review</h1>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start"
      >
        {/* Left: Delivery Details */}
        <div className="lg:col-span-7 bg-white border border-[#E5E4DF] p-6 sm:p-8 space-y-6">
          <h2 className="font-editorial text-2xl text-[#111111]">1. Recipient & Address</h2>

          {error && (
            <div className="p-4 bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#111111] mb-1.5">
                Customer Full Name *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Aarav Shrestha"
                className="w-full border border-[#D4D2CA] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#111111]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1.5">
                Phone Number *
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

            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1.5">
                Email (Optional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full border border-[#D4D2CA] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#111111]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1.5">
                Province *
              </label>
              <select
                required
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="w-full border border-[#D4D2CA] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#111111]"
              >
                {PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1.5">
                District *
              </label>
              <input
                type="text"
                required
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="e.g. Lalitpur"
                className="w-full border border-[#D4D2CA] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#111111]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1.5">
                Municipality *
              </label>
              <input
                type="text"
                required
                value={municipality}
                onChange={(e) => setMunicipality(e.target.value)}
                placeholder="e.g. Lalitpur Metropolitan City"
                className="w-full border border-[#D4D2CA] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#111111]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#111111] mb-1.5">
                Ward Number *
              </label>
              <input
                type="text"
                required
                value={wardNumber}
                onChange={(e) => setWardNumber(e.target.value)}
                placeholder="e.g. 03"
                className="w-full border border-[#D4D2CA] px-3.5 py-2.5 text-sm tabular-nums focus:outline-none focus:border-[#111111]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#111111] mb-1.5">
                Full Delivery Address & Landmark *
              </label>
              <input
                type="text"
                required
                value={fullAddress}
                onChange={(e) => setFullAddress(e.target.value)}
                placeholder="Street name, house number, nearby landmark"
                className="w-full border border-[#D4D2CA] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#111111]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#111111] mb-1.5">
                Order Notes (Optional)
              </label>
              <textarea
                rows={3}
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Preferred delivery window or courier instructions"
                className="w-full border border-[#D4D2CA] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#111111]"
              />
            </div>
          </div>

          <div className="border-t border-[#ECEAE4] pt-6">
            <h2 className="font-editorial text-2xl text-[#111111] mb-3">2. Payment Method</h2>
            <div className="border border-[#111111] bg-[#F8F7F4] p-4 flex items-start gap-3">
              <Banknote className="w-5 h-5 text-[#111111] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-[#111111]">
                  Cash on Delivery (COD)
                </div>
                <p className="text-xs text-[#52524E] mt-1">
                  Cash on Delivery is the sole payment method. Pay the exact grand total in cash
                  to our courier partner upon delivery. Orders remain unpaid until physical hand-off.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Mandatory Itemized Pre-Submission Review */}
        <div className="lg:col-span-5 bg-white border border-[#E5E4DF] p-6 sm:p-8 space-y-6 lg:sticky lg:top-24">
          <h2 className="font-editorial text-2xl text-[#111111]">Order Review</h2>

          <div className="divide-y divide-[#ECEAE4] border-t border-b border-[#ECEAE4]">
            {cart.map((item) => (
              <div key={item.variantId} className="py-3.5 flex justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <div className="font-medium text-[#111111]">{item.productName}</div>
                  <div className="text-xs text-[#6B6B66] mt-0.5">
                    Size: {item.size} · Color: {item.colorName}
                  </div>
                  <div className="text-xs text-[#6B6B66] tabular-nums mt-0.5">
                    Qty: {item.quantity} × {formatCurrency(item.unitPrice, currency)}
                  </div>
                </div>
                <div className="font-medium tabular-nums text-[#111111] shrink-0">
                  {formatCurrency(item.unitPrice * item.quantity, currency)}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between text-[#52524E]">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatCurrency(subtotal, currency)}</span>
            </div>
            <div className="flex justify-between text-[#52524E]">
              <span>Delivery Charge</span>
              <span className="tabular-nums">
                {deliveryCharge === 0 ? 'Complimentary' : formatCurrency(deliveryCharge, currency)}
              </span>
            </div>
            <div className="flex justify-between text-[#52524E]">
              <span>Payment Method</span>
              <span className="font-medium text-[#111111]">Cash on Delivery</span>
            </div>
            <div className="flex justify-between text-base font-semibold text-[#111111] pt-3 border-t border-[#ECEAE4]">
              <span>Grand Total (Due on Delivery)</span>
              <span className="tabular-nums">{formatCurrency(grandTotal, currency)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-4 bg-[#111111] text-white text-xs font-semibold tracking-wider uppercase hover:bg-[#2A2A28] disabled:bg-[#8A8882] transition-colors"
          >
            {submitting ? 'Confirming Order...' : 'Place Cash on Delivery Order'}
          </button>

          <div className="flex items-center gap-2 text-xs text-[#6B6B66]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Final totals and stock availability are verified securely on our server.</span>
          </div>
        </div>
      </form>
    </div>
  );
}
