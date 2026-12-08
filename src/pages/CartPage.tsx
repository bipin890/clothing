import { Minus, Plus, Trash2 } from 'lucide-react';
import { FashionImage } from '../components/FashionImage';
import { useStore } from '../context/StoreContext';
import { formatCurrency } from '../lib/format';

export function CartPage() {
  const {
    cart,
    updateCartQuantity,
    removeFromCart,
    subtotal,
    deliveryCharge,
    grandTotal,
    settings,
    navigate,
  } = useStore();

  const currency = settings?.currencySymbol ?? 'NPR ';

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-12">
      <div className="border-b border-[#E5E4DF] pb-6 mb-10">
        <h1 className="font-editorial text-4xl text-[#111111]">Shopping Bag</h1>
      </div>

      {cart.length === 0 ? (
        <div className="bg-white border border-[#E5E4DF] py-20 text-center space-y-4">
          <p className="text-sm text-[#6B6B66]">Your shopping bag is currently empty.</p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-7 py-3 bg-[#111111] text-white text-xs font-medium tracking-wider uppercase hover:bg-[#2A2A28]"
          >
            Continue Shopping
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-8 space-y-4">
            {cart.map((item) => (
              <div
                key={item.variantId}
                className="bg-white border border-[#E5E4DF] p-5 flex flex-col sm:flex-row gap-5 items-start sm:items-center"
              >
                <div
                  onClick={() => navigate(`/product/${item.productSlug}`)}
                  className="w-24 h-32 bg-[#F3F2EE] shrink-0 cursor-pointer overflow-hidden"
                >
                  <FashionImage
                    src={item.imageUrl}
                    alt={item.productName}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <h2
                    onClick={() => navigate(`/product/${item.productSlug}`)}
                    className="text-base font-medium text-[#111111] cursor-pointer hover:underline"
                  >
                    {item.productName}
                  </h2>
                  <p className="text-xs text-[#6B6B66]">
                    Size: {item.size} · Color: {item.colorName} · SKU:{' '}
                    <span className="font-mono">{item.sku}</span>
                  </p>
                  <p className="text-sm text-[#3D3D3A] tabular-nums pt-1">
                    Unit Price: {formatCurrency(item.unitPrice, currency)}
                  </p>
                </div>

                <div className="flex items-center gap-6 self-end sm:self-center">
                  <div className="inline-flex items-center border border-[#D4D2CA]">
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(item.variantId, item.quantity - 1)}
                      aria-label="Decrease quantity"
                      className="w-9 h-9 flex items-center justify-center hover:bg-[#F3F2EE]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-9 text-center text-xs font-medium tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(item.variantId, item.quantity + 1)}
                      disabled={item.quantity >= item.maxStock}
                      aria-label="Increase quantity"
                      className="w-9 h-9 flex items-center justify-center hover:bg-[#F3F2EE] disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="text-right min-w-[90px]">
                    <div className="text-sm font-semibold tabular-nums text-[#111111]">
                      {formatCurrency(item.unitPrice * item.quantity, currency)}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeFromCart(item.variantId)}
                    aria-label="Remove item"
                    className="p-2 text-[#8A8882] hover:text-red-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4 bg-white border border-[#E5E4DF] p-6 space-y-5">
            <h2 className="font-editorial text-2xl text-[#111111]">Order Summary</h2>
            <div className="space-y-2.5 text-sm border-t border-[#ECEAE4] pt-4">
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
              <div className="flex justify-between font-semibold text-base text-[#111111] border-t border-[#ECEAE4] pt-3">
                <span>Grand Total</span>
                <span className="tabular-nums">{formatCurrency(grandTotal, currency)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="w-full py-3.5 bg-[#111111] text-white text-xs font-semibold tracking-wider uppercase hover:bg-[#2A2A28] transition-colors"
            >
              Proceed to COD Checkout
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
