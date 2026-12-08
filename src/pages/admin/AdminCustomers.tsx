import { useEffect, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { formatDateTime } from '../../lib/format';

interface CustomerRow {
  id: number;
  fullName: string;
  phone: string;
  email: string | null;
  province: string;
  district: string;
  municipality: string;
  wardNumber: string;
  fullAddress: string;
  totalOrders: number;
  updatedAt: string;
}

export function AdminCustomers() {
  const { apiFetch } = useAdminAuth();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch('/api/admin/customers');
        if (res.ok) {
          const data = await res.json();
          setCustomers(data.customers || []);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [apiFetch]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">Customers</h2>
        <p className="text-xs text-neutral-500">
          Verified Cash on Delivery recipients aggregated by phone number.
        </p>
      </div>

      <div className="bg-white border border-neutral-200 overflow-x-auto">
        {loading ? (
          <div className="p-8 text-xs text-neutral-500">Loading customers...</div>
        ) : customers.length === 0 ? (
          <div className="p-10 text-center text-xs text-neutral-500">
            No customer records yet.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-500">
              <tr>
                <th className="py-3 px-4 font-medium">Full Name</th>
                <th className="py-3 px-4 font-medium">Phone / Email</th>
                <th className="py-3 px-4 font-medium">Address</th>
                <th className="py-3 px-4 font-medium text-right">Orders</th>
                <th className="py-3 px-4 font-medium text-right">Last Order</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-neutral-50">
                  <td className="py-3 px-4 font-medium text-neutral-900">{c.fullName}</td>
                  <td className="py-3 px-4">
                    <div className="tabular-nums">{c.phone}</div>
                    {c.email && <div className="text-neutral-500">{c.email}</div>}
                  </td>
                  <td className="py-3 px-4 text-neutral-600">
                    {c.fullAddress}, Ward {c.wardNumber}, {c.municipality}, {c.district},{' '}
                    {c.province}
                  </td>
                  <td className="py-3 px-4 text-right font-medium tabular-nums">
                    {c.totalOrders}
                  </td>
                  <td className="py-3 px-4 text-right text-neutral-500 tabular-nums">
                    {formatDateTime(c.updatedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
