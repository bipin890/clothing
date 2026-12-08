import { Component, ReactNode } from 'react';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { StoreProvider, useStore } from './context/StoreContext';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { CartPage } from './pages/CartPage';
import { CatalogPage } from './pages/CatalogPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import {
  AboutPage,
  ContactPage,
  PrivacyPolicyPage,
  TermsPage,
} from './pages/InfoPages';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { TrackOrderPage } from './pages/TrackOrderPage';

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 text-center">
          <div className="space-y-3">
            <h1 className="font-editorial text-3xl text-[#111111]">Something went wrong</h1>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-[#111111] text-white text-xs uppercase tracking-wider"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function StorefrontRouter() {
  const { route, navigate } = useStore();

  if (route === '/admin' || route.startsWith('/admin/')) {
    return (
      <AdminAuthProvider>
        <AdminDashboard />
      </AdminAuthProvider>
    );
  }

  let page: ReactNode;

  if (route === '/') {
    page = <HomePage />;
  } else if (route === '/shop') {
    page = (
      <CatalogPage
        heading="All Drops"
        subheading="480gsm boxy fleece, parachute cargos, cropped utility jackets, and heavyweight cotton tees."
      />
    );
  } else if (route === '/men') {
    page = (
      <CatalogPage
        presetDepartment="Men"
        heading="Men Streetwear"
        subheading="Oversized acid-wash crewnecks, articulated parachute cargos, and heavyweight hoodies."
      />
    );
  } else if (route === '/women') {
    page = (
      <CatalogPage
        presetDepartment="Women"
        heading="Women Streetwear"
        subheading="Cropped canvas utility jackets, boxy fleece, and relaxed everyday silhouettes."
      />
    );
  } else if (route === '/kids') {
    page = (
      <CatalogPage
        presetDepartment="Kids"
        heading="Teens & Juniors"
        subheading="Relaxed organic waffle-knit sets and comfortable daily streetwear for younger teens."
      />
    );
  } else if (route === '/new-arrivals') {
    page = (
      <CatalogPage
        presetNewArrival
        heading="New Drops"
        subheading="Latest small-batch streetwear releases ready for Cash on Delivery."
      />
    );
  } else if (route === '/best-sellers') {
    page = (
      <CatalogPage
        presetBestSeller
        heading="Top Picks"
        subheading="Most-worn hoodies, wide-leg cargos, and boxy tees in rotation."
      />
    );
  } else if (route.startsWith('/product/')) {
    const slug = route.replace('/product/', '').split('/')[0];
    page = <ProductDetailPage slug={slug} />;
  } else if (route === '/cart') {
    page = <CartPage />;
  } else if (route === '/checkout') {
    page = <CheckoutPage />;
  } else if (route === '/order-confirmation') {
    page = <OrderConfirmationPage />;
  } else if (route === '/track-order') {
    page = <TrackOrderPage />;
  } else if (route === '/about') {
    page = <AboutPage />;
  } else if (route === '/contact') {
    page = <ContactPage />;
  } else if (route === '/privacy-policy') {
    page = <PrivacyPolicyPage />;
  } else if (route === '/terms') {
    page = <TermsPage />;
  } else {
    page = (
      <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
        <h1 className="font-editorial text-4xl text-[#111111]">Page Not Found</h1>
        <p className="text-sm text-[#6B6B66]">
          The page you requested could not be found in our archive.
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-7 py-3 bg-[#111111] text-white text-xs font-medium uppercase tracking-wider"
        >
          Return Home
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#111111]">
      <Navbar />
      <main className="flex-1">{page}</main>
      <Footer />
      <CartDrawer />
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <StoreProvider>
        <StorefrontRouter />
      </StoreProvider>
    </AppErrorBoundary>
  );
}
