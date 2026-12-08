import { useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { formatCurrency } from '../lib/format';
import { Product } from '../types/store';
import { FashionImage } from './FashionImage';

interface HeroSlide {
  id: string;
  imageUrl: string;
  alt: string;
  kicker: string;
  title: string;
  subtitle: string;
  priceLabel: string;
  ctaLabel: string;
  ctaPath: string;
}

const SLIDE_INTERVAL_MS = 5000;
const SILK_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function HeroDropSlider({ products }: { products: Product[] }) {
  const { navigate, settings } = useStore();
  const prefersReducedMotion = useReducedMotion();
  const currency = settings?.currencySymbol ?? 'NPR ';

  // Strictly include ONLY New Drops (isNewArrival) and Trending (isBestSeller) items
  const slides: HeroSlide[] = useMemo(() => {
    const curated = products.filter((p) => p.isNewArrival || p.isBestSeller);
    const items: HeroSlide[] = [];

    for (const p of curated) {
      const primaryUrl =
        p.images.find((i) => i.isPrimary)?.imageUrl || p.images[0]?.imageUrl;
      const secondaryUrl = p.images[1]?.imageUrl;
      const slideImg = secondaryUrl || primaryUrl;
      if (!slideImg) continue;

      const labels: string[] = [];
      if (p.isNewArrival) labels.push('New Drop');
      if (p.isBestSeller) labels.push('Trending Now');
      labels.push('Cash on Delivery');

      items.push({
        id: `prod-${p.id}`,
        imageUrl: slideImg,
        alt: `${p.name} editorial look`,
        kicker: labels.join(' · '),
        title: p.name,
        subtitle: p.description,
        priceLabel: formatCurrency(p.effectivePrice, currency),
        ctaLabel: 'Shop This Drop',
        ctaPath: `/product/${p.slug}`,
      });
    }

    if (items.length === 0) {
      items.push({
        id: 'fallback-drop',
        imageUrl: '/src/assets/images/youth_hero_streetwear_1796739025764.jpg',
        alt: 'Atelier Vera Drop 04 streetwear lookbook',
        kicker: 'New Drop · Trending Now · Cash on Delivery',
        title: 'Heavyweight Cuts Built for Daily Rotation',
        subtitle:
          '480gsm boxy hoodies, wide-leg parachute cargos, and washed canvas jackets delivered to your door.',
        priceLabel: '',
        ctaLabel: 'Explore New Drops',
        ctaPath: '/new-arrivals',
      });
    }

    return items;
  }, [products, currency]);

  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (index >= slides.length) setIndex(0);
  }, [slides.length, index]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = window.setTimeout(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [slides.length, index]);

  const current = slides[index] || slides[0];

  return (
    <section
      className="relative w-full h-[76vh] min-h-[520px] max-h-[820px] overflow-hidden bg-[#111111]"
      aria-label="New Drops and Trending Lookbook Slider"
    >
      <AnimatePresence mode="sync" initial={false}>
        <motion.div
          key={current.id}
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 1.06 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.9, ease: SILK_EASE } }}
          transition={{
            opacity: { duration: 1.0, ease: SILK_EASE },
            scale: { duration: 5.8, ease: SILK_EASE },
          }}
          className="absolute inset-0 will-change-transform"
        >
          <FashionImage
            src={current.imageUrl}
            alt={current.alt}
            eager
            className="w-full h-full object-cover object-center"
          />
        </motion.div>
      </AnimatePresence>

      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/15 pointer-events-none" />

      <div className="relative z-10 h-full max-w-[1440px] mx-auto px-4 sm:px-8 pb-12 sm:pb-16 flex flex-col justify-end">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="grid flex-1 max-w-2xl">
            <AnimatePresence initial={false}>
              <motion.div
                key={current.id}
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  transition: { duration: 0.65, delay: 0.14, ease: SILK_EASE },
                }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0, transition: { duration: 0.25 } }
                    : { opacity: 0, y: -10, transition: { duration: 0.32, ease: SILK_EASE } }
                }
                className="col-start-1 row-start-1 space-y-3.5 text-white"
              >
                <p className="text-xs tracking-[0.14em] uppercase text-neutral-300">
                  {current.kicker}
                </p>
                <h1 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.06] [text-wrap:balance]">
                  {current.title}
                </h1>
                <p className="text-sm sm:text-base text-neutral-200 max-w-xl leading-relaxed line-clamp-2">
                  {current.subtitle}
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => navigate(current.ctaPath)}
                    className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-[#2563EB] text-white text-xs font-semibold tracking-wider uppercase hover:bg-[#1D4ED8] transition-colors"
                  >
                    <span>
                      {current.priceLabel
                        ? `${current.ctaLabel} · ${current.priceLabel}`
                        : current.ctaLabel}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/new-arrivals')}
                    className="inline-flex items-center px-6 py-3.5 border border-white/70 text-white text-xs font-medium tracking-wider uppercase hover:bg-white/10 transition-colors"
                  >
                    All New Drops
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Clean Slide Progress Indicators */}
          {slides.length > 1 && (
            <div className="flex items-center gap-2 shrink-0" role="tablist" aria-label="Slide selector">
              {slides.map((s, i) => {
                const isActive = i === index;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Show ${s.title}`}
                    onClick={() => setIndex(i)}
                    className={`relative h-1 overflow-hidden bg-white/30 hover:bg-white/50 transition-colors ${
                      isActive ? 'w-12' : 'w-6'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        key={`${s.id}-${index}`}
                        initial={prefersReducedMotion ? { scaleX: 1 } : { scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{
                          duration: prefersReducedMotion ? 0 : SLIDE_INTERVAL_MS / 1000,
                          ease: 'linear',
                        }}
                        className="absolute inset-0 bg-white origin-left"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
