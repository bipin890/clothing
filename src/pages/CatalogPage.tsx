import { useEffect, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { Product } from '../types/store';

interface CatalogPageProps {
  presetDepartment?: string;
  presetNewArrival?: boolean;
  presetBestSeller?: boolean;
  heading: string;
  subheading: string;
}

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const COLORS = [
  'Washed Charcoal',
  'Acid Black',
  'Olive Drab',
  'Chalk White',
  'Slate Denim',
  'Oatmeal',
];

export function CatalogPage({
  presetDepartment,
  presetNewArrival,
  presetBestSeller,
  heading,
  subheading,
}: CatalogPageProps) {
  const { categories } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const initialCategory = new URLSearchParams(window.location.search).get('category') || 'all';

  const [search, setSearch] = useState('');
  const [categorySlug, setCategorySlug] = useState(initialCategory);
  const [size, setSize] = useState('all');
  const [color, setColor] = useState('all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('newest');
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    const paramCat = new URLSearchParams(window.location.search).get('category') || 'all';
    setCategorySlug(paramCat);
  }, [presetDepartment, presetNewArrival, presetBestSeller]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('q', search.trim());
        if (presetDepartment) params.set('department', presetDepartment);
        if (presetNewArrival) params.set('newArrival', 'true');
        if (presetBestSeller) params.set('bestSeller', 'true');
        if (categorySlug !== 'all') params.set('category', categorySlug);
        if (size !== 'all') params.set('size', size);
        if (color !== 'all') params.set('color', color);
        if (minPrice) params.set('minPrice', minPrice);
        if (maxPrice) params.set('maxPrice', maxPrice);
        params.set('sort', sort);

        const res = await fetch(`/api/products?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        setProducts(Array.isArray(data.products) ? data.products : []);
      } catch (err: any) {
        if (err?.name !== 'AbortError') console.error(err);
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    search,
    presetDepartment,
    presetNewArrival,
    presetBestSeller,
    categorySlug,
    size,
    color,
    minPrice,
    maxPrice,
    sort,
  ]);

  const resetFilters = () => {
    setSearch('');
    setCategorySlug('all');
    setSize('all');
    setColor('all');
    setMinPrice('');
    setMaxPrice('');
    setSort('newest');
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-12">
      <div className="border-b border-[#E5E4DF] pb-8 mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="font-editorial text-4xl sm:text-5xl text-[#111111]">{heading}</h1>
          <p className="text-sm text-[#6B6B66] mt-2 max-w-xl">{subheading}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#6B6B66] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search garments or SKU..."
              className="w-full bg-white border border-[#D4D2CA] pl-9 pr-3 py-2 text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 border border-[#D4D2CA] bg-white text-xs font-medium text-[#111111] hover:border-[#111111] min-h-[38px]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
          </button>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort products"
            className="bg-white border border-[#D4D2CA] px-3 py-2 text-xs font-medium text-[#111111] focus:outline-none focus:border-[#111111] min-h-[38px]"
          >
            <option value="newest">Sort: Newest</option>
            <option value="popularity">Sort: Popularity</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {showFilters && (
        <div className="bg-[#F3F2EE] border border-[#E5E4DF] p-6 mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#3D3D3A] mb-1.5">Category</label>
            <select
              value={categorySlug}
              onChange={(e) => setCategorySlug(e.target.value)}
              className="w-full bg-white border border-[#D4D2CA] px-3 py-2 text-xs text-[#111111]"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D3D3A] mb-1.5">Size</label>
            <select
              value={size}
              onChange={(e) => setSize(e.target.value)}
              className="w-full bg-white border border-[#D4D2CA] px-3 py-2 text-xs text-[#111111]"
            >
              <option value="all">All Sizes</option>
              {SIZES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D3D3A] mb-1.5">Color</label>
            <select
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-full bg-white border border-[#D4D2CA] px-3 py-2 text-xs text-[#111111]"
            >
              <option value="all">All Colors</option>
              {COLORS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D3D3A] mb-1.5">
              Price Range (NPR)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                placeholder="Min"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                className="w-full bg-white border border-[#D4D2CA] px-2.5 py-2 text-xs tabular-nums"
              />
              <span className="text-xs text-[#6B6B66]">–</span>
              <input
                type="number"
                min="0"
                placeholder="Max"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="w-full bg-white border border-[#D4D2CA] px-2.5 py-2 text-xs tabular-nums"
              />
            </div>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={resetFilters}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 border border-[#111111] text-xs font-medium text-[#111111] hover:bg-white transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </button>
          </div>
        </div>
      )}

      <div className="mb-6 text-xs text-[#6B6B66] tabular-nums">
        {loading ? 'Loading collection...' : `${products.length} piece(s) available`}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="space-y-3">
              <div className="aspect-[3/4] bg-[#ECEAE4] animate-pulse" />
              <div className="h-4 w-2/3 bg-[#ECEAE4] animate-pulse" />
              <div className="h-4 w-1/3 bg-[#ECEAE4] animate-pulse" />
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="py-20 text-center border border-[#E5E4DF] bg-white space-y-4">
          <p className="text-sm text-[#52524E]">
            No garments matched your active search or filter criteria.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-6 py-2.5 bg-[#111111] text-white text-xs font-medium"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
