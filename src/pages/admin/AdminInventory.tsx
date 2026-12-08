import { useCallback, useEffect, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';

interface InventoryRow {
  variantId: number;
  productId: number;
  productName: string;
  sku: string;
  variantSku: string;
  size: string;
  colorName: string;
  colorHex: string;
  isActive: boolean;
  quantity: number;
  lowStockThreshold: number;
}

export function AdminInventory() {
  const { apiFetch, staffRole, staffPermissions } = useAdminAuth();
  const [rows, setRows] = useState<InventoryRow[]>([]);
  const [edits, setEdits] = useState<Record<number, { quantity: number; threshold: number }>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const canEdit =
    staffRole === 'OWNER' ||
    staffRole === 'ADMIN' ||
    Boolean(staffPermissions?.canManageInventory);

  const loadInventory = useCallback(async () => {
    const res = await apiFetch('/api/admin/inventory');
    if (res.ok) {
      const data = await res.json();
      setRows(data.inventory || []);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const handleSave = async (row: InventoryRow) => {
    const patch = edits[row.variantId] || {
      quantity: row.quantity,
      threshold: row.lowStockThreshold,
    };
    setSavingId(row.variantId);
    setMessage(null);
    try {
      const res = await apiFetch(`/api/admin/inventory/${row.variantId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          quantity: patch.quantity,
          lowStockThreshold: patch.threshold,
        }),
      });
      if (res.ok) {
        setMessage(`Updated stock for ${row.variantSku}.`);
        await loadInventory();
      }
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">Variant Inventory Ledger</h2>
        <p className="text-xs text-neutral-500">
          Stock levels per size and color combination. Low-stock items are listed first.
        </p>
      </div>

      {message && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {message}
        </div>
      )}

      <div className="bg-white border border-neutral-200 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-500">
            <tr>
              <th className="py-3 px-4 font-medium">Product</th>
              <th className="py-3 px-4 font-medium">Variant SKU</th>
              <th className="py-3 px-4 font-medium">Size / Color</th>
              <th className="py-3 px-4 font-medium">Available Qty</th>
              <th className="py-3 px-4 font-medium">Low-Stock Threshold</th>
              <th className="py-3 px-4 font-medium text-right">Update</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {rows.map((r) => {
              const edit = edits[r.variantId] || {
                quantity: r.quantity,
                threshold: r.lowStockThreshold,
              };
              const isLow = r.quantity <= r.lowStockThreshold;
              return (
                <tr key={r.variantId} className="hover:bg-neutral-50">
                  <td className="py-3 px-4 font-medium text-neutral-900">{r.productName}</td>
                  <td className="py-3 px-4 font-mono text-neutral-500">{r.variantSku}</td>
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full border border-black/15"
                        style={{ backgroundColor: r.colorHex }}
                      />
                      <span>
                        {r.size} · {r.colorName}
                      </span>
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        disabled={!canEdit}
                        value={edit.quantity}
                        onChange={(e) =>
                          setEdits((prev) => ({
                            ...prev,
                            [r.variantId]: {
                              ...edit,
                              quantity: Number(e.target.value),
                            },
                          }))
                        }
                        className={`w-20 border px-2 py-1 tabular-nums ${
                          isLow ? 'border-amber-400 bg-amber-50' : 'border-neutral-300 bg-white'
                        }`}
                      />
                      {isLow && (
                        <span className="text-[11px] font-medium text-amber-700">Low Stock</span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="number"
                      min="0"
                      disabled={!canEdit}
                      value={edit.threshold}
                      onChange={(e) =>
                        setEdits((prev) => ({
                          ...prev,
                          [r.variantId]: {
                            ...edit,
                            threshold: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-20 border border-neutral-300 bg-white px-2 py-1 tabular-nums"
                    />
                  </td>
                  <td className="py-3 px-4 text-right">
                    {canEdit && (
                      <button
                        type="button"
                        disabled={savingId === r.variantId}
                        onClick={() => handleSave(r)}
                        className="px-3 py-1.5 bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-800"
                      >
                        {savingId === r.variantId ? 'Saving...' : 'Save'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
