import { useState } from 'react';
import { FashionImage } from '../components/FashionImage';
import { useStore } from '../context/StoreContext';

export function AboutPage() {
  const { navigate } = useStore();
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-12 space-y-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6 space-y-6">
          <p className="text-xs uppercase tracking-widest text-[#6B6B66]">Our Studio</p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#111111] leading-tight [text-wrap:balance]">
            Heavyweight Streetwear Built for Your Daily Rotation
          </h1>
          <p className="text-sm sm:text-base text-[#52524E] leading-relaxed">
            Atelier Vera designs small-batch boxy hoodies, articulated parachute cargos, cropped
            utility jackets, and 280gsm tees tailored specifically for 16–25 year old creatives,
            students, and street culture.
          </p>
          <p className="text-sm sm:text-base text-[#52524E] leading-relaxed">
            Every drop ships exclusively via Cash on Delivery so you never need a credit card to
            shop—just pick your fit, track your parcel live, and pay cash at your door.
          </p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-7 py-3.5 bg-[#2563EB] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#1D4ED8] transition-colors"
          >
            Browse Current Drops
          </button>
        </div>

        <div className="lg:col-span-6 aspect-[4/3] bg-[#ECECE8] overflow-hidden">
          <FashionImage
            src="/src/assets/images/youth_hero_streetwear_1796739025764.jpg"
            alt="Atelier Vera streetwear lookbook"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { settings } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setError(null);
    setSending(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to send message.');
        return;
      }
      setStatus(data.message);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch {
      setError('Unable to reach server.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-12 grid grid-cols-1 md:grid-cols-12 gap-12">
      <div className="md:col-span-5 space-y-4">
        <h1 className="font-editorial text-4xl text-[#111111]">Client Concierge</h1>
        <p className="text-sm text-[#52524E] leading-relaxed">
          Questions about garment measurements, province delivery timelines, or order updates? Send
          our team a note and we will respond within one business day.
        </p>
        <div className="pt-4 space-y-2 text-sm text-[#3D3D3A]">
          <div>
            <span className="text-xs uppercase text-[#6B6B66] block">Email</span>
            {settings?.supportEmail || 'concierge@ateliervera.com'}
          </div>
          <div>
            <span className="text-xs uppercase text-[#6B6B66] block">Phone</span>
            {settings?.supportPhone || '+977 1 555 0192'}
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="md:col-span-7 bg-white border border-[#E5E4DF] p-6 sm:p-8 space-y-4"
      >
        {status && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {status}
          </div>
        )}
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
        )}

        <div>
          <label className="block text-xs font-medium text-[#111111] mb-1.5">Full Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border border-[#D4D2CA] px-3.5 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#111111] mb-1.5">Email Address</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border border-[#D4D2CA] px-3.5 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#111111] mb-1.5">Subject</label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full border border-[#D4D2CA] px-3.5 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#111111] mb-1.5">Message</label>
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full border border-[#D4D2CA] px-3.5 py-2.5 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={sending}
          className="px-7 py-3 bg-[#111111] text-white text-xs font-medium uppercase tracking-wider"
        >
          {sending ? 'Sending...' : 'Send Message'}
        </button>
      </form>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-12 space-y-6 text-sm text-[#3D3D3A] leading-relaxed">
      <h1 className="font-editorial text-4xl text-[#111111]">Privacy Policy</h1>
      <p>
        Atelier Vera collects only the information necessary to fulfill your Cash on Delivery
        garment orders—specifically your name, phone number, optional email address, and delivery
        destination (province, district, municipality, ward number, and street address).
      </p>
      <p>
        We do not collect or store credit card or online banking credentials because Cash on
        Delivery is our sole payment method. Contact details are shared strictly with our verified
        courier partners for delivery coordination and order tracking verification.
      </p>
      <p>
        Shopping bag selections are stored locally in your browser until checkout. To request
        deletion or correction of customer order records, contact our concierge desk.
      </p>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-12 space-y-6 text-sm text-[#3D3D3A] leading-relaxed">
      <h1 className="font-editorial text-4xl text-[#111111]">Terms & Conditions</h1>
      <p>
        All orders placed through Atelier Vera are fulfilled under Cash on Delivery (COD). Orders
        are confirmed by phone or SMS prior to dispatch and remain marked unpaid until cash is
        collected upon delivery.
      </p>
      <p>
        Garment stock is reserved atomically at checkout. If an order is cancelled prior to
        delivery or returned within 7 days in unworn condition with original tags attached,
        reserved inventory is restored safely to our catalog.
      </p>
      <p>
        Pricing displayed at checkout reflects live server-verified catalog pricing including any
        active seasonal discounts and applicable nationwide delivery fees.
      </p>
    </div>
  );
}
