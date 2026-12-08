import { useEffect, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useStore } from '../../context/StoreContext';
import { formatCurrency, formatDateTime, getStatusBadgeClasses } from '../../lib/format';

interface OverviewData {
  metrics: {
    totalProducts: number;
    totalOrders: number;
    pendingOrders: number;
    confirmedOrders: number;
    deliveredOrders: number;
    deliveredSalesTotal: number;
    lowStockCount: number;
  };
  lowStockItems: Array<{
    variantId: number;
    variantSku: string;
    size: string;
    colorName: string;
    quantity: number;
    lowStockThreshold: number;
    productName: string;
  }>;
  recentOrders: Array<{
    id: number;
    orderNumber: string;
    customerName: string;
    phone: string;
    status: string;
    grandTotal: string;
    createdAt: string;
  }>;
}

export function AdminOverview({ onNavigateTab }: { onNavigateTab: (tab: string) => void }) {
  const { apiFetch } = useAdminAuth();
  const { settings } = useStore();
  const currency = settings?.currencySymbol ?? 'NPR ';
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch('/api/admin/overview');
        if (res.ok && active) {
          setData(await res.json());
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [apiFetch]);

  if (loading || !data) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div key={n} className="h-28 bg-white border border-neutral-200 animate-pulse" />
        ))}
      </div>
    );
  }

  const kpis = [
    { label: 'Delivered Sales (Collected)', value: formatCurrency(data.metrics.deliveredSalesTotal, currency) },
    { label: 'Total Orders', value: String(data.metrics.totalOrders) },
    { label: 'New / Pending Orders', value: String(data.metrics.pendingOrders) },
    { label: 'Confirmed Orders', value: String(data.metrics.confirmedOrders) },
    { label: 'Delivered Orders', value: String(data.metrics.deliveredOrders) },
    { label: 'Catalog Products', value: String(data.metrics.totalProducts) },
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="bg-white border border-neutral-200 p-5">
            <div className="text-xs text-neutral-500">{kpi.label}</div>
            <div className="text-2xl font-semibold text-neutral-900 mt-1 tabular-nums">
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-neutral-200">
          <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-neutral-900">Recent Orders</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="text-xs font-medium text-neutral-600 hover:text-neutral-900 underline"
            >
              Manage Orders
            </button>
          </div>
          {data.recentOrders.length === 0 ? (
            <div className="p-8 text-center text-xs text-neutral-500">
              No customer orders have been placed yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-500">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Order</th>
                    <th className="py-2.5 px-4 font-medium">Customer</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {data.recentOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-neutral-50">
                      <td className="py-3 px-4">
                        <div className="font-mono font-medium text-neutral-900">
                          {o.orderNumber}
                        </div>
                        <div className="text-[11px] text-neutral-500">
                          {formatDateTime(o.createdAt)}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-neutral-900">{o.customerName}</div>
                        <div className="text-[11px] text-neutral-500 tabular-nums">{o.phone}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] border ${getStatusBadgeClasses(
                            o.status
                          )}`}
                        >
                          {o.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-medium tabular-nums">
                        {formatCurrency(o.grandTotal, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-neutral-200">
          <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-neutral-900">
              Low-Stock Alerts ({data.metrics.lowStockCount})
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('inventory')}
              className="text-xs font-medium text-neutral-600 hover:text-neutral-900 underline"
            >
              Adjust Stock
            </button>
          </div>
          {data.lowStockItems.length === 0 ? (
            <div className="p-8 text-center text-xs text-neutral-500">
              All product variants are sufficiently stocked.
            </div>
          ) : (
            <div className="divide-y divide-neutral-100 max-h-[380px] overflow-y-auto">
              {data.lowStockItems.map((item) => (
                <div
                  key={item.variantId}
                  className="px-5 py-3 flex items-center justify-between gap-4 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-neutral-900 truncate">{item.productName}</div>
                    <div className="text-neutral-500 font-mono">
                      {item.size} · {item.colorName} ({item.variantSku})
                    </div>
                  </div>
                  <div
                    className={`font-semibold tabular-nums shrink-0 ${
                      item.quantity === 0 ? 'text-red-700' : 'text-amber-700'
                    }`}
                  >
                    {item.quantity} left
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
