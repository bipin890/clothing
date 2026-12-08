import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useStore } from '../../context/StoreContext';
import { Category } from '../../types/store';

export function AdminCategories() {
  const { apiFetch, staffRole, staffPermissions } = useAdminAuth();
  const { refreshStorefront } = useStore();
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('Unisex');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const canManage =
    staffRole === 'OWNER' ||
    staffRole === 'ADMIN' ||
    Boolean(staffPermissions?.canManageCategories);
  const canDelete = staffRole === 'OWNER' || staffRole === 'ADMIN';

  const loadCategories = useCallback(async () => {
    const res = await apiFetch('/api/admin/categories');
    if (res.ok) {
      const data = await res.json();
      setCategories(data.categories || []);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await apiFetch('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ name, department, description }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not create category.');
      return;
    }
    setName('');
    setDescription('');
    await loadCategories();
    await refreshStorefront();
  };

  const handleDelete = async (id: number) => {
    setError(null);
    const res = await apiFetch(`/api/admin/categories/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Delete failed.');
      return;
    }
    await loadCategories();
    await refreshStorefront();
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">Categories</h2>
        <p className="text-xs text-neutral-500">Organize garments across departments.</p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}

      {canManage && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-neutral-200 p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Category Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Denim"
              className="w-full border border-neutral-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Department</label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full border border-neutral-300 bg-white px-3 py-2 text-xs"
            >
              <option value="Unisex">Unisex</option>
              <option value="Women">Women</option>
              <option value="Men">Men</option>
              <option value="Kids">Kids</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary"
              className="w-full border border-neutral-300 px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            className="h-[34px] bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-800"
          >
            Add Category
          </button>
        </form>
      )}

      <div className="bg-white border border-neutral-200 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-500">
            <tr>
              <th className="py-3 px-4 font-medium">Name</th>
              <th className="py-3 px-4 font-medium">Slug</th>
              <th className="py-3 px-4 font-medium">Department</th>
              <th className="py-3 px-4 font-medium">Description</th>
              <th className="py-3 px-4 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {categories.map((c) => (
              <tr key={c.id} className="hover:bg-neutral-50">
                <td className="py-3 px-4 font-medium text-neutral-900">{c.name}</td>
                <td className="py-3 px-4 font-mono text-neutral-500">{c.slug}</td>
                <td className="py-3 px-4">{c.department}</td>
                <td className="py-3 px-4 text-neutral-600">{c.description}</td>
                <td className="py-3 px-4 text-right">
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDelete(c.id)}
                      aria-label={`Delete ${c.name}`}
                      className="p-1.5 text-neutral-500 hover:text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
