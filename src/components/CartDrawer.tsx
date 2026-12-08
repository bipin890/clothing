import { Minus, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatCurrency } from '../lib/format';
import { FashionImage } from './FashionImage';

export function CartDrawer() {
  const {
    cart,
    isCartOpen,
    setIsCartOpen,
    updateCartQuantity,
    removeFromCart,
    subtotal,
    deliveryCharge,
    grandTotal,
    settings,
    navigate,
  } = useStore();

  if (!isCartOpen) return null;

  const currency = settings?.currencySymbol ?? 'NPR ';
  const freeThreshold = Number(settings?.freeDeliveryThreshold ?? 8000);
  const remainingForFree = Math.max(0, freeThreshold - subtotal);

  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print">
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
        onClick={() => setIsCartOpen(false)}
      />

      <aside
        className="relative z-10 w-full max-w-md bg-[#FAFAFA] h-full flex flex-col border-l border-[#E5E4DF] shadow-2xl"
        aria-label="Shopping Bag"
      >
        <div className="px-6 py-5 border-b border-[#E5E4DF] flex items-center justify-between">
          <div>
            <h2 className="font-editorial text-2xl font-medium text-[#111111]">Shopping Bag</h2>
            <p className="text-xs text-[#6B6B66] mt-0.5">
              {cart.length === 0
                ? 'Your bag is currently empty'
                : `${cart.reduce((s, i) => s + i.quantity, 0)} garment(s) selected`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            aria-label="Close shopping bag"
            className="p-2 text-[#52524E] hover:text-[#111111] min-w-[40px] min-h-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {cart.length > 0 && (
          <div className="px-6 py-2.5 bg-[#F3F2EE] border-b border-[#E5E4DF] text-xs text-[#3D3D3A]">
            {remainingForFree === 0
              ? 'Your order qualifies for complimentary nationwide delivery.'
              : `Add ${formatCurrency(remainingForFree, currency)} more for complimentary delivery.`}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {cart.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <p className="text-sm text-[#6B6B66]">
                Discover tailored outerwear, Belgian linen, and cashmere knitwear.
              </p>
              <button
                type="button"
                onClick={() => {
                  setIsCartOpen(false);
                  navigate('/shop');
                }}
                className="px-6 py-3 bg-[#111111] text-white text-xs font-medium tracking-wide hover:bg-[#2A2A28] transition-colors"
              >
                Explore Collection
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.variantId}
                className="flex gap-4 pb-5 border-b border-[#ECEAE4] last:border-b-0"
              >
                <div
                  onClick={() => {
                    setIsCartOpen(false);
                    navigate(`/product/${item.productSlug}`);
                  }}
                  className="w-20 h-24 bg-[#F3F2EE] shrink-0 cursor-pointer overflow-hidden"
                >
                  <FashionImage
                    src={item.imageUrl}
                    alt={item.productName}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-medium text-[#111111] truncate">
                        {item.productName}
                      </h3>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.variantId)}
                        aria-label={`Remove ${item.productName}`}
                        className="text-[#8A8882] hover:text-red-700 p-1 -mt-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#6B6B66] mt-0.5">
                      Size {item.size} · {item.colorName}
                    </p>
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border border-[#D4D2CA]">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.variantId, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="w-8 h-8 flex items-center justify-center text-[#3D3D3A] hover:bg-[#F3F2EE]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-medium tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.variantId, item.quantity + 1)}
                        disabled={item.quantity >= item.maxStock}
                        aria-label="Increase quantity"
                        className="w-8 h-8 flex items-center justify-center text-[#3D3D3A] hover:bg-[#F3F2EE] disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <span className="text-sm font-medium tabular-nums text-[#111111]">
                      {formatCurrency(item.unitPrice * item.quantity, currency)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-[#E5E4DF] p-6 space-y-4 bg-[#FAFAFA]">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#52524E]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCurrency(subtotal, currency)}</span>
              </div>
              <div className="flex justify-between text-[#52524E]">
                <span>Delivery (Cash on Delivery)</span>
                <span className="tabular-nums">
                  {deliveryCharge === 0 ? 'Complimentary' : formatCurrency(deliveryCharge, currency)}
                </span>
              </div>
              <div className="flex justify-between font-semibold text-[#111111] pt-2 border-t border-[#ECEAE4]">
                <span>Estimated Total</span>
                <span className="tabular-nums">{formatCurrency(grandTotal, currency)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setIsCartOpen(false);
                  navigate('/cart');
                }}
                className="py-3 px-4 border border-[#111111] text-[#111111] text-xs font-medium hover:bg-[#F3F2EE] transition-colors whitespace-nowrap"
              >
                View Bag
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCartOpen(false);
                  navigate('/checkout');
                }}
                className="py-3 px-4 bg-[#111111] text-white text-xs font-medium hover:bg-[#2A2A28] transition-colors whitespace-nowrap"
              >
                COD Checkout
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
