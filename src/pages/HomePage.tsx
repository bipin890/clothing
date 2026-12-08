import { useEffect, useState } from 'react';
import { FashionImage } from '../components/FashionImage';
import { HeroDropSlider } from '../components/HeroDropSlider';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { Product } from '../types/store';

export function HomePage() {
  const { navigate, categories } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeShowcase, setActiveShowcase] = useState<'featured' | 'new' | 'best'>('featured');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterMsg, setNewsletterMsg] = useState<string | null>(null);
  const [newsletterError, setNewsletterError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/products?sort=popularity');
        if (!res.ok) return;
        const data = await res.json();
        if (active) setProducts(Array.isArray(data.products) ? data.products : []);
      } catch (err) {
        console.error('Failed to load homepage products:', err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const displayedProducts = products
    .filter((p) => {
      if (activeShowcase === 'new') return p.isNewArrival;
      if (activeShowcase === 'best') return p.isBestSeller;
      return p.isFeatured || true;
    })
    .slice(0, 6);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterMsg(null);
    setNewsletterError(null);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newsletterEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNewsletterError(data.error || 'Subscription failed.');
      } else {
        setNewsletterMsg(data.message);
        setNewsletterEmail('');
      }
    } catch {
      setNewsletterError('Unable to reach server. Please try again.');
    }
  };

  return (
    <div>
      {/* 1. Continuous Looping New Drop & Trending Hero Slider */}
      <HeroDropSlider products={products} />

      {/* 2. Shop by Fit & Department */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-8 py-16 sm:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs text-[#6B6B66] tracking-wider uppercase">Shop by Style</p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#111111] mt-1">
              Streetwear Uniforms
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#52524E]">
            {categories.slice(0, 6).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate(`/shop?category=${cat.slug}`)}
                className="hover:text-[#111111] underline underline-offset-4 decoration-transparent hover:decoration-[#111111] transition-colors whitespace-nowrap"
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          {[
            {
              title: 'Women',
              subtitle: 'Cropped canvas jackets, wide denim & boxy fleece',
              path: '/women',
              img: '/src/assets/images/youth_women_street_1796739025571.jpg',
            },
            {
              title: 'Men',
              subtitle: 'Acid-wash crewnecks, parachute cargos & carpenter fits',
              path: '/men',
              img: '/src/assets/images/youth_men_street_1796739026664.jpg',
            },
            {
              title: 'Unisex Hoodies',
              subtitle: '480gsm zip hoodies, oversized tees & teen essentials',
              path: '/shop?category=hoodies-fleece',
              img: '/src/assets/images/youth_hoodie_product_1796739027619.jpg',
            },
          ].map((dept) => (
            <div
              key={dept.title}
              onClick={() => navigate(dept.path)}
              className="group relative aspect-[3/4] overflow-hidden bg-[#ECECE8] cursor-pointer"
            >
              <FashionImage
                src={dept.img}
                alt={`${dept.title} streetwear edit`}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 text-white">
                <h3 className="font-editorial text-3xl font-semibold">{dept.title}</h3>
                <p className="text-xs text-neutral-200 mt-1">{dept.subtitle}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Current Drops Grid */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-8 py-12 border-t border-[#E5E4DF]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-10">
          <div>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#111111]">
              Current Drops
            </h2>
            <p className="text-sm text-[#6B6B66] mt-1">
              Relaxed boxy silhouettes shipped across all 7 provinces with Cash on Delivery.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-[#ECECE8]">
            {[
              { id: 'featured', label: 'Featured' },
              { id: 'new', label: 'New Drops' },
              { id: 'best', label: 'Top Picks' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveShowcase(tab.id as 'featured' | 'new' | 'best')}
                className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeShowcase === tab.id
                    ? 'bg-white text-[#111111] shadow-xs'
                    : 'text-[#52524E] hover:text-[#111111]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3].map((n) => (
              <div key={n} className="space-y-3">
                <div className="aspect-[3/4] bg-[#ECECE8] animate-pulse" />
                <div className="h-4 w-2/3 bg-[#ECECE8] animate-pulse" />
                <div className="h-4 w-1/3 bg-[#ECECE8] animate-pulse" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {displayedProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        <div className="mt-12 text-center">
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-8 py-3.5 border border-[#111111] text-[#111111] text-xs font-semibold tracking-wider uppercase hover:bg-[#111111] hover:text-white transition-colors"
          >
            Browse All Pieces
          </button>
        </div>
      </section>

      {/* 4. Studio Spec, Youth Community Reviews & Drop Alerts */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-8 py-16 border-t border-[#E5E4DF]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between bg-[#ECECE8] p-8 sm:p-10">
            <div className="space-y-4">
              <p className="text-xs tracking-wider uppercase text-[#6B6B66]">
                Why Young Buyers Pick Us
              </p>
              <h2 className="font-editorial text-3xl font-semibold text-[#111111] leading-tight [text-wrap:balance]">
                True Boxy Fits, Heavy Cotton & Card-Free Cash on Delivery
              </h2>
              <p className="text-sm text-[#52524E] leading-relaxed">
                No thin promo-blank fabrics and no online card required. We knit 280gsm jersey tees
                and 480gsm French terry hoodies built to keep their boxy drape through campus,
                skate sessions, and studio nights.
              </p>
            </div>

            <form
              onSubmit={handleNewsletter}
              className="mt-8 pt-8 border-t border-[#D8D7D0] space-y-3"
            >
              <label htmlFor="newsletter-email" className="block text-xs font-semibold text-[#111111]">
                Get Early Drop Alerts
              </label>
              <div className="flex gap-2">
                <input
                  id="newsletter-email"
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="your@email.com"
                  className="flex-1 min-w-0 bg-white border border-[#D4D2CA] px-3.5 py-2.5 text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#2563EB] text-white text-xs font-semibold whitespace-nowrap hover:bg-[#1D4ED8] transition-colors"
                >
                  Notify Me
                </button>
              </div>
              {newsletterMsg && <p className="text-xs text-emerald-700">{newsletterMsg}</p>}
              {newsletterError && <p className="text-xs text-red-700">{newsletterError}</p>}
            </form>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {[
              {
                quote:
                  'The 480gsm zip hoodie actually sits cropped at the waist without bunching up. Paid cash right at my hostel gate in Lalitpur the next day.',
                author: 'Suyog Karki, 20',
                role: 'CS Undergraduate · Kathmandu',
              },
              {
                quote:
                  'Finally wide parachute cargos with proper knee pleats and drawstring hems that look clean over chunky sneakers. Zero hassle ordering with COD.',
                author: 'Riya Maharjan, 19',
                role: 'Visual Arts Student · Patan',
              },
              {
                quote:
                  'I wear the 280gsm Chalk White boxy tee three times a week—collar is still tight after 15 washes and the shoulder drop is spot on.',
                author: 'Nischal Tamang, 22',
                role: 'Freelance Video Editor · Pokhara',
              },
              {
                quote:
                  'Cropped slate utility jacket goes with literally everything in my closet. Super easy to track my order live by phone number.',
                author: 'Anushka Bista, 23',
                role: 'UI Designer · Bhaktapur',
              },
            ].map((item) => (
              <div
                key={item.author}
                className="border border-[#E5E4DF] bg-white p-6 flex flex-col justify-between space-y-4"
              >
                <p className="text-sm text-[#3D3D3A] leading-relaxed">“{item.quote}”</p>
                <div className="pt-2 border-t border-[#F0EFEA]">
                  <div className="text-sm font-semibold text-[#111111]">{item.author}</div>
                  <div className="text-xs text-[#6B6B66]">{item.role}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
