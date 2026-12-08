import { useStore } from '../context/StoreContext';

export function Footer() {
  const { navigate, settings } = useStore();

  const link = (path: string, label: string) => (
    <a
      href={path}
      onClick={(e) => {
        e.preventDefault();
        navigate(path);
      }}
      className="text-sm text-[#52524E] hover:text-[#111111] transition-colors block py-1"
    >
      {label}
    </a>
  );

  return (
    <footer className="bg-[#F3F2EE] border-t border-[#E5E4DF] mt-20 no-print">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12">
          <div className="md:col-span-4 space-y-4">
            <div className="font-editorial text-2xl tracking-[0.06em] text-[#111111]">
              {settings?.storeName || 'ATELIER VERA'}
            </div>
            <p className="text-sm text-[#52524E] leading-relaxed max-w-sm">
              {settings?.tagline || 'Architectural Essentials & Tailored Silhouettes'}. Every
              garment is dispatched with inspected Cash on Delivery convenience across all
              provinces.
            </p>
            <div className="text-xs text-[#6B6B66] space-y-1 pt-2">
              <p>{settings?.supportEmail || 'concierge@ateliervera.com'}</p>
              <p>{settings?.supportPhone || '+977 1 555 0192'}</p>
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-[#111111] uppercase">
              Collections
            </h3>
            <div>
              {link('/shop', 'Shop All')}
              {link('/women', 'Women')}
              {link('/men', 'Men')}
              {link('/kids', 'Kids')}
              {link('/new-arrivals', 'New Arrivals')}
              {link('/best-sellers', 'Best Sellers')}
            </div>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-[#111111] uppercase">
              Client Services
            </h3>
            <div>
              {link('/track-order', 'Track Your Order')}
              {link('/cart', 'Shopping Bag')}
              {link('/about', 'About Atelier Vera')}
              {link('/contact', 'Contact Concierge')}
            </div>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-[#111111] uppercase">
              Policies & Operations
            </h3>
            <div>
              {link('/privacy-policy', 'Privacy Policy')}
              {link('/terms', 'Terms & Conditions')}
              {link('/admin', 'Staff & Admin Portal')}
            </div>
          </div>
        </div>

        <div className="border-t border-[#E5E4DF] mt-12 pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#6B6B66]">
          <p>
            © {new Date().getFullYear()} {settings?.storeName || 'ATELIER VERA'}. All rights
            reserved.
          </p>
          <p>Payment Method: Cash on Delivery · Nationwide Coverage</p>
        </div>
      </div>
    </footer>
  );
}
