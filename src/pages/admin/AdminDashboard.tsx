import { useState } from 'react';
import {
  Boxes,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PlusSquare,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useStore } from '../../context/StoreContext';
import { Product } from '../../types/store';
import { AdminCategories } from './AdminCategories';
import { AdminCustomers } from './AdminCustomers';
import { AdminInventory } from './AdminInventory';
import { AdminOrders } from './AdminOrders';
import { AdminOverview } from './AdminOverview';
import { AdminProductForm } from './AdminProductForm';
import { AdminProducts } from './AdminProducts';
import { AdminSettings } from './AdminSettings';
import { AdminStaff } from './AdminStaff';

type AdminTab =
  | 'dashboard'
  | 'products'
  | 'add-product'
  | 'categories'
  | 'orders'
  | 'inventory'
  | 'customers'
  | 'staff'
  | 'settings';

export function AdminDashboard() {
  const { navigate } = useStore();
  const {
    firebaseUser,
    authReady,
    ownerBootstrapped,
    staffProfile,
    staffRole,
    authError,
    loadingStaff,
    signInWithGoogle,
    logout,
    claimOwner,
  } = useAdminAuth();

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [ownerName, setOwnerName] = useState('');
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);

  if (!authReady || ownerBootstrapped === null || loadingStaff) {
    return (
      <div className="min-h-screen bg-[#F5F5F4] flex items-center justify-center p-6">
        <div className="text-xs text-neutral-600">Verifying administrative credentials...</div>
      </div>
    );
  }

  // Unauthenticated Gate
  if (!firebaseUser) {
    return (
      <div className="min-h-screen bg-[#F5F5F4] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-neutral-200 p-8 space-y-6">
          <div className="space-y-2">
            <div className="font-editorial text-2xl text-neutral-900">ATELIER VERA</div>
            <h1 className="text-lg font-semibold text-neutral-900">
              {ownerBootstrapped ? 'Admin & Staff Sign-In' : 'Initial Store Owner Setup'}
            </h1>
            <p className="text-xs text-neutral-600 leading-relaxed">
              {ownerBootstrapped
                ? 'Sign in with your authorized Google account to access inventory, catalog, and order fulfillment.'
                : 'No owner account exists yet. Sign in with Google to claim the initial Owner account for this store.'}
            </p>
          </div>

          <button
            type="button"
            onClick={signInWithGoogle}
            className="w-full py-3 px-4 bg-neutral-900 text-white text-xs font-medium uppercase tracking-wider hover:bg-neutral-800 transition-colors"
          >
            Continue with Google
          </button>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full py-2 text-xs text-neutral-500 hover:text-neutral-900"
          >
            Return to Storefront
          </button>
        </div>
      </div>
    );
  }

  // Signed in with Firebase, but no Owner exists yet -> One-time Owner Claim Form
  if (!staffProfile && !ownerBootstrapped) {
    const handleClaim = async (e: React.FormEvent) => {
      e.preventDefault();
      setClaimError(null);
      setClaiming(true);
      try {
        await claimOwner(ownerName || firebaseUser.displayName || 'Store Owner');
      } catch (err: any) {
        setClaimError(err?.message || 'Unable to claim owner account.');
      } finally {
        setClaiming(false);
      }
    };

    return (
      <div className="min-h-screen bg-[#F5F5F4] flex items-center justify-center p-4">
        <form
          onSubmit={handleClaim}
          className="w-full max-w-md bg-white border border-neutral-200 p-8 space-y-5"
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <ShieldCheck className="w-4 h-4" />
              <span>One-Time Owner Setup</span>
            </div>
            <h1 className="text-lg font-semibold text-neutral-900">Claim Store Ownership</h1>
            <p className="text-xs text-neutral-600">
              Signed in as <span className="font-medium">{firebaseUser.email}</span>. Completing
              this step locks initial owner setup permanently.
            </p>
          </div>

          {claimError && (
            <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-800">
              {claimError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-neutral-800 mb-1">
              Owner Full Name
            </label>
            <input
              type="text"
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder={firebaseUser.displayName || 'Your full name'}
              className="w-full border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={claiming}
            className="w-full py-3 bg-neutral-900 text-white text-xs font-semibold uppercase tracking-wider hover:bg-neutral-800"
          >
            {claiming ? 'Provisioning Owner...' : 'Activate Owner Dashboard'}
          </button>

          <button
            type="button"
            onClick={logout}
            className="w-full py-2 text-xs text-neutral-500 hover:text-neutral-900"
          >
            Sign Out
          </button>
        </form>
      </div>
    );
  }

  // Signed in, but unauthorized or disabled
  if (!staffProfile) {
    return (
      <div className="min-h-screen bg-[#F5F5F4] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-neutral-200 p-8 space-y-5">
          <h1 className="text-lg font-semibold text-neutral-900">Access Restricted</h1>
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3">
            {authError ||
              `Account ${firebaseUser.email} is not authorized as active store staff.`}
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={logout}
              className="flex-1 py-2.5 bg-neutral-900 text-white text-xs font-medium"
            >
              Sign Out
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex-1 py-2.5 border border-neutral-300 text-xs font-medium"
            >
              Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    ownerOnly?: boolean;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'add-product', label: 'Add Product', icon: PlusSquare },
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'inventory', label: 'Inventory', icon: Boxes },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'staff', label: 'Staff Management', icon: ShieldCheck, ownerOnly: true },
    { id: 'settings', label: 'Store Settings', icon: Settings, ownerOnly: true },
  ];

  const visibleNav = navItems.filter((item) => !item.ownerOnly || staffRole === 'OWNER');

  const selectTab = (id: AdminTab) => {
    if (id !== 'add-product') setEditingProduct(null);
    setTab(id);
    setMobileSidebarOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F5F5F4] flex text-neutral-900">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex w-64 bg-white border-r border-neutral-200 flex-col justify-between shrink-0">
        <div>
          <div className="h-16 px-6 border-b border-neutral-200 flex items-center justify-between">
            <span className="font-editorial text-xl tracking-wide text-neutral-900">
              ATELIER VERA
            </span>
          </div>

          <nav className="p-4 space-y-1">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-neutral-900 text-white'
                      : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-neutral-200 space-y-3">
          <div className="text-xs">
            <div className="font-medium text-neutral-900 truncate">{staffProfile.fullName}</div>
            <div className="text-neutral-500 text-[11px] truncate">
              {staffRole} · {staffProfile.email}
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-2 px-3 py-2 border border-neutral-300 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-white h-full flex flex-col justify-between p-4">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
                <span className="font-editorial text-xl">ATELIER VERA</span>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  className="p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="mt-4 space-y-1">
                {visibleNav.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectTab(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium ${
                        tab === item.id ? 'bg-neutral-900 text-white' : 'text-neutral-700'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-2 px-3 py-2 border border-neutral-300 text-xs font-medium"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print h-16 bg-white border-b border-neutral-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2"
              aria-label="Open admin navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs text-neutral-500">
              Admin Console /{' '}
              <span className="font-medium text-neutral-900 capitalize">
                {tab.replace('-', ' ')}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-3.5 py-1.5 border border-neutral-300 text-xs font-medium text-neutral-700 hover:border-neutral-900 whitespace-nowrap"
          >
            View Storefront
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1400px] w-full">
          {tab === 'dashboard' && <AdminOverview onNavigateTab={(t) => selectTab(t as AdminTab)} />}
          {tab === 'products' && (
            <AdminProducts
              onAddNew={() => {
                setEditingProduct(null);
                setTab('add-product');
              }}
              onEdit={(prod) => {
                setEditingProduct(prod);
                setTab('add-product');
              }}
            />
          )}
          {tab === 'add-product' && (
            <AdminProductForm
              editingProduct={editingProduct}
              onDone={() => {
                setEditingProduct(null);
                setTab('products');
              }}
              onCancel={() => {
                setEditingProduct(null);
                setTab('products');
              }}
            />
          )}
          {tab === 'categories' && <AdminCategories />}
          {tab === 'orders' && <AdminOrders />}
          {tab === 'inventory' && <AdminInventory />}
          {tab === 'customers' && <AdminCustomers />}
          {tab === 'staff' && staffRole === 'OWNER' && <AdminStaff />}
          {tab === 'settings' && staffRole === 'OWNER' && <AdminSettings />}
        </main>
      </div>
    </div>
  );
}
