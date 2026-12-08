import { useCallback, useEffect, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { formatDateTime } from '../../lib/format';
import { AuditLogEntry, StaffProfile } from '../../types/store';

const ORDER_STATUSES = ['New', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Returned'];

export function AdminStaff() {
  const { apiFetch, staffProfile } = useAdminAuth();
  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'ADMIN' | 'STAFF'>('STAFF');
  const [canManageProducts, setCanManageProducts] = useState(false);
  const [canManageInventory, setCanManageInventory] = useState(false);
  const [canManageCategories, setCanManageCategories] = useState(false);
  const [canViewOrders, setCanViewOrders] = useState(true);
  const [canUpdateOrderStatus, setCanUpdateOrderStatus] = useState(true);
  const [allowedStatuses, setAllowedStatuses] = useState<string[]>([
    'Confirmed',
    'Processing',
    'Shipped',
  ]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [sRes, aRes] = await Promise.all([
      apiFetch('/api/admin/staff'),
      apiFetch('/api/admin/audit-logs'),
    ]);
    if (sRes.ok) {
      const sData = await sRes.json();
      setStaff(sData.staff || []);
    }
    if (aRes.ok) {
      const aData = await aRes.json();
      setAuditLogs(aData.logs || []);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const res = await apiFetch('/api/admin/staff', {
      method: 'POST',
      body: JSON.stringify({
        email,
        fullName,
        role,
        permissions: {
          canManageProducts,
          canManageInventory,
          canManageCategories,
          canViewOrders,
          canUpdateOrderStatus,
          allowedOrderStatuses: allowedStatuses,
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not add staff account.');
      return;
    }
    setEmail('');
    setFullName('');
    setMessage(`Added ${email} as ${role}. They can now sign in with Google.`);
    loadData();
  };

  const toggleActive = async (member: StaffProfile) => {
    setError(null);
    const res = await apiFetch(`/api/admin/staff/${member.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !member.isActive }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Update failed.');
      return;
    }
    loadData();
  };

  const changeRole = async (member: StaffProfile, newRole: 'ADMIN' | 'STAFF') => {
    setError(null);
    const res = await apiFetch(`/api/admin/staff/${member.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ role: newRole }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Role update failed.');
      return;
    }
    loadData();
  };

  return (
    <div className="space-y-10">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">
          Staff Accounts & Access Control
        </h2>
        <p className="text-xs text-neutral-500">
          Only the store Owner can invite, assign roles, or disable admin and staff accounts.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}
      {message && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {message}
        </div>
      )}

      {/* Add Staff Form */}
      <form
        onSubmit={handleCreateStaff}
        className="bg-white border border-neutral-200 p-6 space-y-5"
      >
        <h3 className="text-sm font-semibold text-neutral-900">Invite Staff Member</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Google Email *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff@ateliervera.com"
              className="w-full border border-neutral-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Sita Rai"
              className="w-full border border-neutral-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Role *</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'ADMIN' | 'STAFF')}
              className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
            >
              <option value="STAFF">STAFF (Order Processing)</option>
              <option value="ADMIN">ADMIN (Catalog + Orders)</option>
            </select>
          </div>
        </div>

        {role === 'STAFF' && (
          <div className="border-t border-neutral-100 pt-4 space-y-3 text-xs">
            <div className="font-medium text-neutral-800">Granular Staff Permissions</div>
            <div className="flex flex-wrap gap-4">
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={canManageProducts}
                  onChange={(e) => setCanManageProducts(e.target.checked)}
                />
                <span>Add/Edit Products</span>
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={canManageInventory}
                  onChange={(e) => setCanManageInventory(e.target.checked)}
                />
                <span>Adjust Inventory</span>
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={canManageCategories}
                  onChange={(e) => setCanManageCategories(e.target.checked)}
                />
                <span>Manage Categories</span>
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={canViewOrders}
                  onChange={(e) => setCanViewOrders(e.target.checked)}
                />
                <span>View Orders</span>
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={canUpdateOrderStatus}
                  onChange={(e) => setCanUpdateOrderStatus(e.target.checked)}
                />
                <span>Update Order Status</span>
              </label>
            </div>

            {canUpdateOrderStatus && (
              <div>
                <div className="text-neutral-600 mb-1.5">Allowed Order Status Transitions:</div>
                <div className="flex flex-wrap gap-2">
                  {ORDER_STATUSES.map((st) => {
                    const active = allowedStatuses.includes(st);
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() =>
                          setAllowedStatuses((prev) =>
                            prev.includes(st) ? prev.filter((s) => s !== st) : [...prev, st]
                          )
                        }
                        className={`px-2.5 py-1 border text-[11px] ${
                          active
                            ? 'bg-neutral-900 text-white border-neutral-900'
                            : 'bg-white text-neutral-600 border-neutral-300'
                        }`}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <button
          type="submit"
          className="px-5 py-2 bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-800"
        >
          Create Staff Account
        </button>
      </form>

      {/* Staff List */}
      <div className="bg-white border border-neutral-200 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-500">
            <tr>
              <th className="py-3 px-4 font-medium">Member</th>
              <th className="py-3 px-4 font-medium">Role</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium">Last Login</th>
              <th className="py-3 px-4 text-right font-medium">Controls</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {staff.map((m) => {
              const isSelf = m.id === staffProfile?.id;
              const isOwner = m.role === 'OWNER';
              return (
                <tr key={m.id}>
                  <td className="py-3 px-4">
                    <div className="font-medium text-neutral-900">{m.fullName}</div>
                    <div className="text-neutral-500">{m.email}</div>
                  </td>
                  <td className="py-3 px-4">
                    {isOwner || isSelf ? (
                      <span className="font-semibold text-neutral-900">{m.role}</span>
                    ) : (
                      <select
                        value={m.role}
                        onChange={(e) => changeRole(m, e.target.value as 'ADMIN' | 'STAFF')}
                        className="border border-neutral-300 bg-white px-2 py-1 text-xs"
                      >
                        <option value="ADMIN">ADMIN</option>
                        <option value="STAFF">STAFF</option>
                      </select>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <span className={m.isActive ? 'text-emerald-700' : 'text-red-700'}>
                      {m.isActive ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-neutral-500 tabular-nums">
                    {m.lastLoginAt ? formatDateTime(m.lastLoginAt) : 'Pending first sign-in'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {!isOwner && !isSelf && (
                      <button
                        type="button"
                        onClick={() => toggleActive(m)}
                        className="px-3 py-1 border border-neutral-300 hover:border-neutral-900 text-xs"
                      >
                        {m.isActive ? 'Disable' : 'Enable'}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Security Audit Log */}
      <div className="bg-white border border-neutral-200">
        <div className="px-5 py-4 border-b border-neutral-200">
          <h3 className="text-sm font-semibold text-neutral-900">Administrative Audit Log</h3>
        </div>
        <div className="overflow-x-auto max-h-80">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-500">
              <tr>
                <th className="py-2.5 px-4 font-medium">Timestamp</th>
                <th className="py-2.5 px-4 font-medium">Actor</th>
                <th className="py-2.5 px-4 font-medium">Action</th>
                <th className="py-2.5 px-4 font-medium">Entity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 px-4 tabular-nums text-neutral-500">
                    {formatDateTime(log.createdAt)}
                  </td>
                  <td className="py-2.5 px-4">
                    {log.actorEmail} ({log.actorRole})
                  </td>
                  <td className="py-2.5 px-4 font-mono">{log.action}</td>
                  <td className="py-2.5 px-4 text-neutral-600">
                    {log.entityType} {log.entityId ? `#${log.entityId}` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
