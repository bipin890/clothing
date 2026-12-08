import { useEffect, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { FashionImage } from '../../components/FashionImage';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useStore } from '../../context/StoreContext';
import { Category, Product } from '../../types/store';

const ALL_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

interface VariantRow {
  size: string;
  colorName: string;
  colorHex: string;
  quantity: number;
  lowStockThreshold: number;
}

export function AdminProductForm({
  editingProduct,
  onDone,
  onCancel,
}: {
  editingProduct: Product | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { apiFetch } = useAdminAuth();
  const { refreshStorefront } = useStore();
  const [categories, setCategories] = useState<Category[]>([]);

  const [name, setName] = useState(editingProduct?.name || '');
  const [description, setDescription] = useState(editingProduct?.description || '');
  const [fabricCare, setFabricCare] = useState(
    editingProduct?.fabricCare || 'Dry clean or gentle cold wash. Lay flat to dry.'
  );
  const [sku, setSku] = useState(editingProduct?.sku || '');
  const [categoryId, setCategoryId] = useState<number>(editingProduct?.categoryId || 0);
  const [department, setDepartment] = useState(editingProduct?.department || 'Women');
  const [regularPrice, setRegularPrice] = useState(
    editingProduct ? String(editingProduct.regularPriceNum) : ''
  );
  const [discountedPrice, setDiscountedPrice] = useState(
    editingProduct?.discountedPriceNum ? String(editingProduct.discountedPriceNum) : ''
  );
  const [isFeatured, setIsFeatured] = useState(editingProduct?.isFeatured ?? false);
  const [isNewArrival, setIsNewArrival] = useState(editingProduct?.isNewArrival ?? true);
  const [isBestSeller, setIsBestSeller] = useState(editingProduct?.isBestSeller ?? false);
  const [isPublished, setIsPublished] = useState(editingProduct?.isPublished ?? true);

  const [images, setImages] = useState<
    Array<{ imageUrl: string; altText: string; isPrimary: boolean }>
  >(
    editingProduct?.images.map((i) => ({
      imageUrl: i.imageUrl,
      altText: i.altText,
      isPrimary: i.isPrimary,
    })) || []
  );

  const [variants, setVariants] = useState<VariantRow[]>(
    editingProduct?.variants
      .filter((v) => v.isActive)
      .map((v) => ({
        size: v.size,
        colorName: v.colorName,
        colorHex: v.colorHex,
        quantity: v.quantity,
        lowStockThreshold: v.lowStockThreshold,
      })) || [
      { size: 'S', colorName: 'Charcoal', colorHex: '#27272A', quantity: 10, lowStockThreshold: 5 },
      { size: 'M', colorName: 'Charcoal', colorHex: '#27272A', quantity: 10, lowStockThreshold: 5 },
      { size: 'L', colorName: 'Charcoal', colorHex: '#27272A', quantity: 10, lowStockThreshold: 5 },
    ]
  );

  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#18181B');
  const [selectedSizesForBatch, setSelectedSizesForBatch] = useState<string[]>(['S', 'M', 'L']);
  const [batchQty, setBatchQty] = useState(10);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const res = await apiFetch('/api/admin/categories');
      if (res.ok) {
        const data = await res.json();
        const cats: Category[] = data.categories || [];
        setCategories(cats);
        if (!editingProduct && cats.length > 0) {
          setCategoryId((prev) => prev || cats[0].id);
        }
      }
    })();
  }, [apiFetch, editingProduct]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Failed to read file'));
          reader.readAsDataURL(file);
        });
        const res = await apiFetch('/api/admin/upload', {
          method: 'POST',
          body: JSON.stringify({ dataUrl }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Image upload failed');
          continue;
        }
        setImages((prev) => [
          ...prev,
          { imageUrl: data.url, altText: name || 'Product image', isPrimary: prev.length === 0 },
        ]);
      }
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const addColorBatch = () => {
    const cleanName = newColorName.trim();
    if (!cleanName || selectedSizesForBatch.length === 0) return;
    setVariants((prev) => {
      const next = [...prev];
      for (const size of selectedSizesForBatch) {
        if (!next.some((v) => v.size === size && v.colorName.toLowerCase() === cleanName.toLowerCase())) {
          next.push({
            size,
            colorName: cleanName,
            colorHex: newColorHex,
            quantity: batchQty,
            lowStockThreshold: 5,
          });
        }
      }
      return next;
    });
    setNewColorName('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = {
        name,
        description,
        fabricCare,
        sku,
        categoryId,
        department,
        regularPrice: Number(regularPrice),
        discountedPrice: discountedPrice ? Number(discountedPrice) : null,
        isFeatured,
        isNewArrival,
        isBestSeller,
        isPublished,
        images,
        variants,
      };

      const url = editingProduct
        ? `/api/admin/products/${editingProduct.id}`
        : '/api/admin/products';
      const method = editingProduct ? 'PUT' : 'POST';
      const res = await apiFetch(url, {
        method,
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not save product.');
        return;
      }
      await refreshStorefront();
      onDone();
    } catch {
      setError('Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-8 max-w-4xl">
      <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
        <h2 className="text-lg font-semibold text-neutral-900">
          {editingProduct ? `Edit Product: ${editingProduct.name}` : 'Add New Product'}
        </h2>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 border border-neutral-300 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
        >
          Cancel
        </button>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}

      {/* Basic Details */}
      <div className="bg-white border border-neutral-200 p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-neutral-800 mb-1">Product Name *</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-neutral-800 mb-1">SKU *</label>
          <input
            type="text"
            required
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            placeholder="AV-JK-109"
            className="w-full border border-neutral-300 px-3 py-2 text-sm font-mono uppercase"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-neutral-800 mb-1">Department *</label>
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="w-full border border-neutral-300 bg-white px-3 py-2 text-sm"
          >
            <option value="Women">Women</option>
            <option value="Men">Men</option>
            <option value="Kids">Kids</option>
            <option value="Unisex">Unisex</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-neutral-800 mb-1">Category *</label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(Number(e.target.value))}
            className="w-full border border-neutral-300 bg-white px-3 py-2 text-sm"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-neutral-800 mb-1">
              Regular Price *
            </label>
            <input
              type="number"
              required
              min="0"
              step="0.01"
              value={regularPrice}
              onChange={(e) => setRegularPrice(e.target.value)}
              className="w-full border border-neutral-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-800 mb-1">
              Discounted Price
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={discountedPrice}
              onChange={(e) => setDiscountedPrice(e.target.value)}
              placeholder="Optional"
              className="w-full border border-neutral-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-neutral-800 mb-1">Description *</label>
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-neutral-800 mb-1">
            Material & Care
          </label>
          <input
            type="text"
            value={fabricCare}
            onChange={(e) => setFabricCare(e.target.value)}
            className="w-full border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="sm:col-span-2 flex flex-wrap gap-5 pt-2 text-xs">
          {[
            { label: 'Published on Storefront', checked: isPublished, set: setIsPublished },
            { label: 'Featured Collection', checked: isFeatured, set: setIsFeatured },
            { label: 'New Arrival', checked: isNewArrival, set: setIsNewArrival },
            { label: 'Best Seller', checked: isBestSeller, set: setIsBestSeller },
          ].map((flag) => (
            <label key={flag.label} className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={flag.checked}
                onChange={(e) => flag.set(e.target.checked)}
              />
              <span>{flag.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Multi-Image Uploader */}
      <div className="bg-white border border-neutral-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-neutral-900">Product Images</h3>
            <p className="text-xs text-neutral-500">
              Upload multiple JPEG, PNG, or WEBP files (validated on server).
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-4 py-2 bg-neutral-900 text-white text-xs font-medium cursor-pointer hover:bg-neutral-800">
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'Uploading...' : 'Upload Images'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={uploading}
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={imageUrlInput}
            onChange={(e) => setImageUrlInput(e.target.value)}
            placeholder="Or paste an image path/URL (/src/assets/... or https://...)"
            className="flex-1 border border-neutral-300 px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={() => {
              if (!imageUrlInput.trim()) return;
              setImages((prev) => [
                ...prev,
                {
                  imageUrl: imageUrlInput.trim(),
                  altText: name || 'Product image',
                  isPrimary: prev.length === 0,
                },
              ]);
              setImageUrlInput('');
            }}
            className="px-4 py-2 border border-neutral-900 text-xs font-medium"
          >
            Add URL
          </button>
        </div>

        {images.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
            {images.map((img, idx) => (
              <div key={idx} className="border border-neutral-200 p-2 space-y-2">
                <div className="aspect-[3/4] bg-neutral-100 overflow-hidden">
                  <FashionImage
                    src={img.imageUrl}
                    alt={img.altText}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      setImages((prev) =>
                        prev.map((item, i) => ({ ...item, isPrimary: i === idx }))
                      )
                    }
                    className={
                      img.isPrimary ? 'font-semibold text-neutral-900' : 'text-neutral-500 underline'
                    }
                  >
                    {img.isPrimary ? 'Primary' : 'Set Primary'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-red-700"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Size & Color Variant Matrix */}
      <div className="bg-white border border-neutral-200 p-6 space-y-4">
        <h3 className="text-sm font-semibold text-neutral-900">
          Size, Color & Stock Combinations
        </h3>

        <div className="bg-neutral-50 border border-neutral-200 p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-neutral-700 mb-1">
                Color Name
              </label>
              <input
                type="text"
                value={newColorName}
                onChange={(e) => setNewColorName(e.target.value)}
                placeholder="e.g. Espresso"
                className="w-full border border-neutral-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-neutral-700 mb-1">
                Color Swatch
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={newColorHex}
                  onChange={(e) => setNewColorHex(e.target.value)}
                  className="h-8 w-12 border border-neutral-300 p-0.5 bg-white"
                />
                <span className="font-mono text-xs text-neutral-600">{newColorHex}</span>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-neutral-700 mb-1">
                Initial Stock Qty
              </label>
              <input
                type="number"
                min="0"
                value={batchQty}
                onChange={(e) => setBatchQty(Number(e.target.value))}
                className="w-full border border-neutral-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {ALL_SIZES.map((sz) => {
                const checked = selectedSizesForBatch.includes(sz);
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() =>
                      setSelectedSizesForBatch((prev) =>
                        prev.includes(sz) ? prev.filter((s) => s !== sz) : [...prev, sz]
                      )
                    }
                    className={`px-2.5 py-1 text-xs border ${
                      checked
                        ? 'bg-neutral-900 text-white border-neutral-900'
                        : 'bg-white text-neutral-700 border-neutral-300'
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={addColorBatch}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-neutral-900 text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Size/Color Variants</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-neutral-200 text-neutral-500">
              <tr>
                <th className="py-2 pr-3 font-medium">Size</th>
                <th className="py-2 px-3 font-medium">Color</th>
                <th className="py-2 px-3 font-medium">Stock Qty</th>
                <th className="py-2 px-3 font-medium">Low-Stock Alert</th>
                <th className="py-2 pl-3 text-right font-medium">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {variants.map((v, idx) => (
                <tr key={`${v.size}-${v.colorName}-${idx}`}>
                  <td className="py-2 pr-3 font-medium">{v.size}</td>
                  <td className="py-2 px-3">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full border border-black/15"
                        style={{ backgroundColor: v.colorHex }}
                      />
                      <span>{v.colorName}</span>
                    </span>
                  </td>
                  <td className="py-2 px-3">
                    <input
                      type="number"
                      min="0"
                      value={v.quantity}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, quantity: Number(e.target.value) } : row
                          )
                        )
                      }
                      className="w-20 border border-neutral-300 px-2 py-1 tabular-nums"
                    />
                  </td>
                  <td className="py-2 px-3">
                    <input
                      type="number"
                      min="0"
                      value={v.lowStockThreshold}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, lowStockThreshold: Number(e.target.value) }
                              : row
                          )
                        )
                      }
                      className="w-20 border border-neutral-300 px-2 py-1 tabular-nums"
                    />
                  </td>
                  <td className="py-2 pl-3 text-right">
                    <button
                      type="button"
                      onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-neutral-400 hover:text-red-700 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="px-6 py-2.5 border border-neutral-300 text-xs font-medium text-neutral-700"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-8 py-2.5 bg-neutral-900 text-white text-xs font-semibold uppercase tracking-wider hover:bg-neutral-800 disabled:opacity-50"
        >
          {saving ? 'Saving...' : editingProduct ? 'Update Product' : 'Create Product'}
        </button>
      </div>
    </form>
  );
}
