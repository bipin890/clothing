import { useStore } from '../context/StoreContext';
import { formatCurrency } from '../lib/format';
import { Product } from '../types/store';
import { FashionImage } from './FashionImage';

export function ProductCard({ product }: { product: Product }) {
  const { navigate, settings } = useStore();
  const currency = settings?.currencySymbol ?? 'NPR ';
  const primaryImg =
    product.images.find((i) => i.isPrimary)?.imageUrl || product.images[0]?.imageUrl || null;
  const secondaryImg = product.images[1]?.imageUrl || null;

  const hasDiscount =
    product.discountedPriceNum !== null &&
    product.discountedPriceNum < product.regularPriceNum;

  const uniqueColors = Array.from(
    new Map(product.variants.map((v) => [v.colorName, v.colorHex])).entries()
  );

  const metaParts = [product.category?.name || product.department];
  if (product.isNewArrival) metaParts.push('New Arrival');
  else if (product.isBestSeller) metaParts.push('Best Seller');

  return (
    <article
      onClick={() => navigate(`/product/${product.slug}`)}
      className="group cursor-pointer flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F3F2EE]">
        <FashionImage
          src={primaryImg}
          alt={product.name}
          className={`w-full h-full object-cover transition-opacity duration-300 ${
            secondaryImg ? 'group-hover:opacity-0' : 'group-hover:scale-[1.02] transition-transform duration-500'
          }`}
        />
        {secondaryImg && (
          <FashionImage
            src={secondaryImg}
            alt={`${product.name} alternate view`}
            className="absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          />
        )}
        {product.totalStock === 0 && (
          <div className="absolute bottom-3 left-3 bg-[#111111]/85 text-white text-[11px] tracking-wide px-2.5 py-1">
            Sold Out
          </div>
        )}
      </div>

      <div className="pt-3.5 space-y-1">
        <div className="text-xs text-[#6B6B66] flex items-center gap-1.5 truncate">
          {metaParts.map((part, idx) => (
            <span key={part} className="inline-flex items-center gap-1.5">
              {idx > 0 && <span aria-hidden="true">·</span>}
              <span>{part}</span>
            </span>
          ))}
        </div>

        <h3 className="text-[15px] font-medium text-[#111111] leading-snug group-hover:underline underline-offset-4 decoration-[#A3A199]">
          {product.name}
        </h3>

        <div className="flex items-center justify-between pt-0.5">
          <div className="flex items-baseline gap-2 tabular-nums text-[15px]">
            <span className="font-medium text-[#111111]">
              {formatCurrency(product.effectivePrice, currency)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-[#8A8882] line-through">
                {formatCurrency(product.regularPriceNum, currency)}
              </span>
            )}
          </div>

          {uniqueColors.length > 0 && (
            <div className="flex items-center gap-1.5" aria-label="Available colors">
              {uniqueColors.slice(0, 4).map(([colorName, colorHex]) => (
                <span
                  key={colorName}
                  title={colorName}
                  className="w-2.5 h-2.5 rounded-full border border-black/15"
                  style={{ backgroundColor: colorHex }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
