import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { applyDynamicFavicon } from '../lib/faviconBadge';
import { CartItem, Category, Order, StoreSettings } from '../types/store';

interface StoreContextValue {
  route: string;
  navigate: (path: string) => void;
  settings: StoreSettings | null;
  categories: Category[];
  refreshStorefront: () => Promise<void>;
  cart: CartItem[];
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (item: CartItem) => void;
  updateCartQuantity: (variantId: number, quantity: number) => void;
  removeFromCart: (variantId: number) => void;
  clearCart: () => void;
  cartCount: number;
  subtotal: number;
  deliveryCharge: number;
  grandTotal: number;
  lastOrderConfirmation: { order: Order; items: any[] } | null;
  setLastOrderConfirmation: (data: { order: Order; items: any[] } | null) => void;
}

const CART_STORAGE_KEY = 'atelier_vera_cart_v1';

const StoreContext = createContext<StoreContextValue | null>(null);

const ROUTE_META: Record<string, { title: string; description: string }> = {
  '/': {
    title: 'Atelier Vera — Heavyweight Streetwear & Youth Essentials',
    description:
      'Shop 480gsm boxy hoodies, parachute cargos, cropped utility jackets, and oversized tees with Cash on Delivery.',
  },
  '/shop': {
    title: 'Shop All Drops — Atelier Vera',
    description: 'Browse all streetwear hoodies, cargos, denim, utility jackets, and boxy tees.',
  },
  '/men': {
    title: 'Men Streetwear — Atelier Vera',
    description: 'Oversized crewnecks, carpenter pants, parachute cargos, and heavyweight tees for men.',
  },
  '/women': {
    title: 'Women Streetwear — Atelier Vera',
    description: 'Cropped canvas utility jackets, wide-leg washed denim, and boxy fleece for women.',
  },
  '/kids': {
    title: 'Teens & Youth — Atelier Vera',
    description: 'Everyday heavyweight cotton hoodies, joggers, and boxy fits for younger teens.',
  },
  '/new-arrivals': {
    title: 'New Drops — Atelier Vera',
    description: 'Latest limited streetwear releases and seasonal drops.',
  },
  '/best-sellers': {
    title: 'Top Picks — Atelier Vera',
    description: 'Most-worn hoodies, wide-leg cargos, and boxy tees in rotation.',
  },
  '/cart': {
    title: 'Shopping Bag — Atelier Vera',
    description: 'Review your selected garments before Cash on Delivery checkout.',
  },
  '/checkout': {
    title: 'Cash on Delivery Checkout — Atelier Vera',
    description: 'Complete your order with nationwide Cash on Delivery.',
  },
  '/track-order': {
    title: 'Track Order — Atelier Vera',
    description: 'Check live fulfillment status using your order number and phone number.',
  },
  '/about': {
    title: 'About Us — Atelier Vera',
    description: 'Our material philosophy, tailoring standards, and responsible craftsmanship.',
  },
  '/contact': {
    title: 'Contact Concierge — Atelier Vera',
    description: 'Reach Atelier Vera client services for sizing, order updates, and showroom inquiries.',
  },
  '/privacy-policy': {
    title: 'Privacy Policy — Atelier Vera',
    description: 'How Atelier Vera handles and protects your delivery and account information.',
  },
  '/terms': {
    title: 'Terms & Conditions — Atelier Vera',
    description: 'Cash on Delivery terms, shipping policy, and garment exchange conditions.',
  },
  '/admin': {
    title: 'Admin Console — Atelier Vera',
    description: 'Protected inventory, product catalog, staff RBAC, and order management.',
  },
};

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<string>(() => window.location.pathname || '/');
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [lastOrderConfirmation, setLastOrderConfirmation] = useState<{
    order: Order;
    items: any[];
  } | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const refreshStorefront = useCallback(async () => {
    try {
      const res = await fetch('/api/storefront/init');
      if (!res.ok) return;
      const data = await res.json();
      setSettings(data.settings ?? null);
      setCategories(Array.isArray(data.categories) ? data.categories : []);
    } catch (err) {
      console.error('Failed to initialize storefront:', err);
    }
  }, []);

  useEffect(() => {
    refreshStorefront();
  }, [refreshStorefront]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const base = route.startsWith('/admin')
      ? '/admin'
      : route.startsWith('/product/')
        ? '/shop'
        : route;
    const meta = ROUTE_META[base] || ROUTE_META['/'];
    document.title = meta.title;
    const descTag = document.querySelector('meta[name="description"]');
    if (descTag) descTag.setAttribute('content', meta.description);
  }, [route]);

  const navigate = useCallback((path: string) => {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    if (normalized !== window.location.pathname + window.location.search) {
      window.history.pushState({}, '', normalized);
    }
    const cleanPath = normalized.split('?')[0] || '/';
    setRoute(cleanPath);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const addToCart = useCallback((item: CartItem) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.variantId === item.variantId);
      if (existing) {
        return prev.map((c) =>
          c.variantId === item.variantId
            ? {
                ...c,
                quantity: Math.min(c.maxStock, c.quantity + item.quantity),
                maxStock: item.maxStock,
                unitPrice: item.unitPrice,
              }
            : c
        );
      }
      return [...prev, item];
    });
    setIsCartOpen(true);
  }, []);

  const updateCartQuantity = useCallback((variantId: number, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((c) => c.variantId !== variantId));
      return;
    }
    setCart((prev) =>
      prev.map((c) =>
        c.variantId === variantId ? { ...c, quantity: Math.min(c.maxStock, quantity) } : c
      )
    );
  }, []);

  const removeFromCart = useCallback((variantId: number) => {
    setCart((prev) => prev.filter((c) => c.variantId !== variantId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  useEffect(() => {
    applyDynamicFavicon(settings?.faviconUrl, cartCount);
  }, [settings?.faviconUrl, cartCount]);

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [cart]
  );

  const deliveryCharge = useMemo(() => {
    if (cart.length === 0) return 0;
    const defaultCharge = Number(settings?.defaultDeliveryCharge ?? 150);
    const freeThreshold = Number(settings?.freeDeliveryThreshold ?? 8000);
    return subtotal >= freeThreshold ? 0 : defaultCharge;
  }, [cart.length, subtotal, settings]);

  const grandTotal = subtotal + deliveryCharge;

  return (
    <StoreContext.Provider
      value={{
        route,
        navigate,
        settings,
        categories,
        refreshStorefront,
        cart,
        isCartOpen,
        setIsCartOpen,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        cartCount,
        subtotal,
        deliveryCharge,
        grandTotal,
        lastOrderConfirmation,
        setLastOrderConfirmation,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
