import { useCallback, useEffect, useState } from 'react';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { FashionImage } from '../../components/FashionImage';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useStore } from '../../context/StoreContext';
import { formatCurrency } from '../../lib/format';
import { Product } from '../../types/store';

export function AdminProducts({
  onEdit,
  onAddNew,
}: {
  onEdit: (product: Product) => void;
  onAddNew: () => void;
}) {
  const { apiFetch, staffRole, staffPermissions } = useAdminAuth();
  const { settings } = useStore();
  const currency = settings?.currencySymbol ?? 'NPR ';
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const canEdit =
    staffRole === 'OWNER' || staffRole === 'ADMIN' || Boolean(staffPermissions?.canManageProducts);
  const canDelete = staffRole === 'OWNER' || staffRole === 'ADMIN';

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/admin/products');
      const data = await res.json();
      if (res.ok) setProducts(data.products || []);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const toggleFlag = async (
    product: Product,
    field: 'isPublished' | 'isFeatured' | 'isNewArrival'
  ) => {
    setError(null);
    const res = await apiFetch(`/api/admin/products/${product.id}/flags`, {
      method: 'PATCH',
      body: JSON.stringify({ [field]: !product[field] }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || 'Failed to update product.');
      return;
    }
    loadProducts();
  };

  const handleDelete = async (product: Product) => {
    setError(null);
    const res = await apiFetch(`/api/admin/products/${product.id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || 'Delete failed.');
      return;
    }
    loadProducts();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900">Product Catalog</h2>
          <p className="text-xs text-neutral-500">
            Changes sync immediately to the live customer storefront.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={onAddNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-800"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}

      {loading ? (
        <div className="bg-white border border-neutral-200 p-8 text-xs text-neutral-500">
          Loading products...
        </div>
      ) : (
        <div className="bg-white border border-neutral-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-500">
              <tr>
                <th className="py-3 px-4 font-medium">Product</th>
                <th className="py-3 px-4 font-medium">Department / Category</th>
                <th className="py-3 px-4 font-medium text-right">Price</th>
                <th className="py-3 px-4 font-medium text-right">Stock</th>
                <th className="py-3 px-4 font-medium">Visibility & Flags</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {products.map((p) => {
                const img = p.images.find((i) => i.isPrimary)?.imageUrl || p.images[0]?.imageUrl;
                return (
                  <tr key={p.id} className="hover:bg-neutral-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-12 bg-neutral-100 shrink-0 overflow-hidden">
                          <FashionImage
                            src={img}
                            alt={p.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div>
                          <div className="font-medium text-neutral-900">{p.name}</div>
                          <div className="font-mono text-[11px] text-neutral-500">{p.sku}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-neutral-600">
                      {p.department} · {p.category?.name || 'Uncategorized'}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      <div className="font-medium text-neutral-900">
                        {formatCurrency(p.effectivePrice, currency)}
                      </div>
                      {p.discountedPriceNum !== null && (
                        <div className="text-[11px] text-neutral-400 line-through">
                          {formatCurrency(p.regularPriceNum, currency)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      <span
                        className={`font-medium ${
                          p.totalStock <= 5 ? 'text-amber-700' : 'text-neutral-900'
                        }`}
                      >
                        {p.totalStock}
                      </span>
                      <span className="text-neutral-400"> ({p.variants.length} vars)</span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() => toggleFlag(p, 'isPublished')}
                          className={`px-2 py-0.5 border text-[11px] ${
                            p.isPublished
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-neutral-100 text-neutral-600 border-neutral-300'
                          }`}
                        >
                          {p.isPublished ? 'Published' : 'Draft'}
                        </button>
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() => toggleFlag(p, 'isFeatured')}
                          className={`px-2 py-0.5 border text-[11px] ${
                            p.isFeatured
                              ? 'bg-neutral-900 text-white border-neutral-900'
                              : 'bg-white text-neutral-500 border-neutral-200'
                          }`}
                        >
                          Featured
                        </button>
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() => toggleFlag(p, 'isNewArrival')}
                          className={`px-2 py-0.5 border text-[11px] ${
                            p.isNewArrival
                              ? 'bg-neutral-900 text-white border-neutral-900'
                              : 'bg-white text-neutral-500 border-neutral-200'
                          }`}
                        >
                          New
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => onEdit(p)}
                            aria-label={`Edit ${p.name}`}
                            className="p-1.5 border border-neutral-200 hover:border-neutral-900 text-neutral-700"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDelete(p)}
                            aria-label={`Delete ${p.name}`}
                            className="p-1.5 border border-neutral-200 hover:border-red-600 text-neutral-600 hover:text-red-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
