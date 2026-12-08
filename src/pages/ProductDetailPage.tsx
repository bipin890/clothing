import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Minus, Plus, Truck } from 'lucide-react';
import { FashionImage } from '../components/FashionImage';
import { useStore } from '../context/StoreContext';
import { formatCurrency } from '../lib/format';
import { Product } from '../types/store';

export function ProductDetailPage({ slug }: { slug: string }) {
  const { navigate, addToCart, settings } = useStore();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const currency = settings?.currencySymbol ?? 'NPR ';

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const res = await fetch(`/api/products/${encodeURIComponent(slug)}`);
        if (!res.ok) {
          if (active) setError('Garment not found or no longer published.');
          return;
        }
        const data = await res.json();
        const prod: Product = data.product;
        if (!active) return;
        setProduct(prod);
        setSelectedImageIdx(0);
        const activeVariants = prod.variants.filter((v) => v.isActive);
        const firstInStock = activeVariants.find((v) => v.quantity > 0) || activeVariants[0];
        if (firstInStock) {
          setSelectedColor(firstInStock.colorName);
          setSelectedSize(firstInStock.size);
        }
      } catch {
        if (active) setError('Unable to load product details.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [slug]);

  const activeVariants = useMemo(
    () => (product ? product.variants.filter((v) => v.isActive) : []),
    [product]
  );

  const uniqueColors = useMemo(
    () =>
      Array.from(new Map(activeVariants.map((v) => [v.colorName, v.colorHex])).entries()).map(
        ([name, hex]) => ({ name, hex })
      ),
    [activeVariants]
  );

  const uniqueSizes = useMemo(() => {
    const order = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
    const present = Array.from(new Set(activeVariants.map((v) => v.size)));
    return present.sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      return a.localeCompare(b);
    });
  }, [activeVariants]);

  const currentVariant = useMemo(
    () =>
      activeVariants.find(
        (v) => v.colorName === selectedColor && v.size === selectedSize
      ) || null,
    [activeVariants, selectedColor, selectedSize]
  );

  useEffect(() => {
    setQuantity(1);
  }, [currentVariant?.id]);

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-7 aspect-[3/4] bg-[#ECEAE4] animate-pulse" />
        <div className="lg:col-span-5 space-y-4">
          <div className="h-8 w-2/3 bg-[#ECEAE4] animate-pulse" />
          <div className="h-6 w-1/3 bg-[#ECEAE4] animate-pulse" />
          <div className="h-32 w-full bg-[#ECEAE4] animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-editorial text-3xl text-[#111111]">Garment Unavailable</h1>
        <p className="text-sm text-[#6B6B66]">{error}</p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="px-6 py-3 bg-[#111111] text-white text-xs font-medium"
        >
          Return to Catalog
        </button>
      </div>
    );
  }

  const images = product.images.length > 0 ? product.images : [];
  const mainImage = images[selectedImageIdx]?.imageUrl || images[0]?.imageUrl || null;
  const hasDiscount =
    product.discountedPriceNum !== null &&
    product.discountedPriceNum < product.regularPriceNum;

  const availableQty = currentVariant?.quantity ?? 0;

  const handleAddToBag = () => {
    if (!currentVariant || availableQty <= 0) return;
    addToCart({
      variantId: currentVariant.id,
      productId: product.id,
      productSlug: product.slug,
      productName: product.name,
      sku: currentVariant.variantSku,
      size: currentVariant.size,
      colorName: currentVariant.colorName,
      colorHex: currentVariant.colorHex,
      imageUrl: mainImage,
      unitPrice: product.effectivePrice,
      quantity,
      maxStock: availableQty,
    });
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 sm:py-12">
      <button
        type="button"
        onClick={() => navigate('/shop')}
        className="inline-flex items-center gap-2 text-xs text-[#52524E] hover:text-[#111111] mb-8"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Collection</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Sticky Left Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[3/4] bg-[#F3F2EE] overflow-hidden">
            <FashionImage
              src={mainImage}
              alt={product.name}
              eager
              className="w-full h-full object-cover"
            />
          </div>

          {images.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`aspect-[3/4] bg-[#F3F2EE] overflow-hidden border transition-colors ${
                    idx === selectedImageIdx ? 'border-[#111111]' : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <FashionImage
                    src={img.imageUrl}
                    alt={img.altText || product.name}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Right Contiguous Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <div className="space-y-2 border-b border-[#E5E4DF] pb-6">
            <div className="text-xs text-[#6B6B66] flex items-center gap-2">
              <span>{product.department}</span>
              <span aria-hidden="true">·</span>
              <span>{product.category?.name || 'Collection'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{currentVariant?.variantSku || product.sku}</span>
            </div>

            <h1 className="font-editorial text-3xl sm:text-4xl text-[#111111] leading-tight">
              {product.name}
            </h1>

            <div className="flex items-baseline gap-3 pt-1 tabular-nums">
              <span className="text-xl font-semibold text-[#111111]">
                {formatCurrency(product.effectivePrice, currency)}
              </span>
              {hasDiscount && (
                <span className="text-sm text-[#8A8882] line-through">
                  {formatCurrency(product.regularPriceNum, currency)}
                </span>
              )}
            </div>
          </div>

          <p className="text-sm text-[#3D3D3A] leading-relaxed">{product.description}</p>

          {/* Color Selector */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#111111]">Color</span>
              <span className="text-[#6B6B66]">{selectedColor}</span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {uniqueColors.map((c) => {
                const active = selectedColor === c.name;
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setSelectedColor(c.name)}
                    aria-label={`Select color ${c.name}`}
                    className={`inline-flex items-center gap-2 px-3 py-2 border text-xs transition-colors ${
                      active
                        ? 'border-[#111111] bg-white font-medium text-[#111111]'
                        : 'border-[#D4D2CA] bg-[#FAFAFA] text-[#52524E] hover:border-[#111111]'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/15"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span>{c.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size Selector */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#111111]">Size</span>
              <span className="text-[#6B6B66] tabular-nums">
                {!currentVariant
                  ? 'Select size'
                  : availableQty === 0
                    ? 'Out of stock'
                    : availableQty <= currentVariant.lowStockThreshold
                      ? `Low stock · ${availableQty} remaining`
                      : `In stock · ${availableQty} available`}
              </span>
            </div>

            <div className="grid grid-cols-6 gap-2">
              {uniqueSizes.map((sz) => {
                const match = activeVariants.find(
                  (v) => v.size === sz && v.colorName === selectedColor
                );
                const outOfStock = !match || match.quantity <= 0;
                const active = selectedSize === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    disabled={!match}
                    onClick={() => setSelectedSize(sz)}
                    className={`py-2.5 text-xs font-medium border transition-colors ${
                      active
                        ? 'border-[#111111] bg-[#111111] text-white'
                        : outOfStock
                          ? 'border-[#E5E4DF] text-[#B3B1AA] line-through bg-[#F6F5F1]'
                          : 'border-[#D4D2CA] bg-white text-[#111111] hover:border-[#111111]'
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity & Primary CTA */}
          <div className="flex items-stretch gap-3 pt-2">
            <div className="inline-flex items-center border border-[#D4D2CA] bg-white">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-11 h-12 flex items-center justify-center text-[#3D3D3A] hover:bg-[#F3F2EE]"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-10 text-center text-sm font-medium tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, availableQty), q + 1))}
                disabled={availableQty <= 0 || quantity >= availableQty}
                aria-label="Increase quantity"
                className="w-11 h-12 flex items-center justify-center text-[#3D3D3A] hover:bg-[#F3F2EE] disabled:opacity-40"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!currentVariant || availableQty <= 0}
              onClick={handleAddToBag}
              className="flex-1 h-12 px-6 bg-[#111111] text-white text-xs font-semibold tracking-wider uppercase hover:bg-[#2A2A28] disabled:bg-[#C9C7C0] disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2"
            >
              {availableQty <= 0 ? (
                'Out of Stock'
              ) : addedFeedback ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Added to Bag</span>
                </>
              ) : (
                'Add to Shopping Bag'
              )}
            </button>
          </div>

          {/* COD & Fabric Care Details */}
          <div className="border-t border-[#E5E4DF] pt-6 space-y-4 text-xs text-[#52524E]">
            <div className="flex items-start gap-3">
              <Truck className="w-4 h-4 text-[#111111] shrink-0 mt-0.5" />
              <div>
                <div className="font-medium text-[#111111]">Cash on Delivery Available</div>
                <p className="mt-0.5 leading-relaxed">
                  Pay in cash only when your parcel is delivered. Complimentary delivery on orders
                  above {formatCurrency(settings?.freeDeliveryThreshold ?? 8000, currency)}.
                </p>
              </div>
            </div>

            <div className="border-t border-[#ECEAE4] pt-4">
              <div className="font-medium text-[#111111] mb-1">Material & Care</div>
              <p className="leading-relaxed">{product.fabricCare}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
