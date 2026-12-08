import { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useStore } from '../../context/StoreContext';

export function AdminSettings() {
  const { apiFetch } = useAdminAuth();
  const { refreshStorefront } = useStore();

  const [storeName, setStoreName] = useState('ATELIER VERA');
  const [tagline, setTagline] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [supportPhone, setSupportPhone] = useState('');
  const [currencySymbol, setCurrencySymbol] = useState('NPR ');
  const [defaultDeliveryCharge, setDefaultDeliveryCharge] = useState('120');
  const [freeDeliveryThreshold, setFreeDeliveryThreshold] = useState('4500');
  const [announcementText, setAnnouncementText] = useState('');
  const [announcementEnabled, setAnnouncementEnabled] = useState(true);
  const [faviconUrl, setFaviconUrl] = useState('');
  const [uploadingFavicon, setUploadingFavicon] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const res = await apiFetch('/api/admin/settings');
      if (res.ok) {
        const data = await res.json();
        const s = data.settings;
        if (s) {
          setStoreName(s.storeName);
          setTagline(s.tagline);
          setSupportEmail(s.supportEmail);
          setSupportPhone(s.supportPhone);
          setCurrencySymbol(s.currencySymbol);
          setDefaultDeliveryCharge(s.defaultDeliveryCharge);
          setFreeDeliveryThreshold(s.freeDeliveryThreshold);
          setAnnouncementText(s.announcementText);
          setAnnouncementEnabled(s.announcementEnabled);
          setFaviconUrl(s.faviconUrl || '');
        }
      }
    })();
  }, [apiFetch]);

  const handleFaviconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFavicon(true);
    setError(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Read failed'));
        reader.readAsDataURL(file);
      });
      const res = await apiFetch('/api/admin/upload', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Favicon upload failed.');
        return;
      }
      setFaviconUrl(data.url);
    } finally {
      setUploadingFavicon(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await apiFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          storeName,
          tagline,
          supportEmail,
          supportPhone,
          currencySymbol,
          defaultDeliveryCharge: Number(defaultDeliveryCharge),
          freeDeliveryThreshold: Number(freeDeliveryThreshold),
          announcementText,
          announcementEnabled,
          faviconUrl: faviconUrl.trim() || null,
        }),
      });
      if (res.ok) {
        await refreshStorefront();
        setMessage('Store settings & favicon saved.');
      } else {
        const d = await res.json();
        setError(d.error || 'Unable to save settings.');
      }
    } finally {
      setSaving(false);
    }
  };

  const previewSrc = faviconUrl.trim() || '/favicon.svg';

  return (
    <form onSubmit={handleSave} className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">Store Settings & Favicon</h2>
        <p className="text-xs text-neutral-500">
          Configure Cash on Delivery shipping fees, storefront brand metadata, announcements, and
          browser tab favicon.
        </p>
      </div>

      {message && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {message}
        </div>
      )}
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}

      <div className="bg-white border border-neutral-200 p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-neutral-700 mb-1">Store Name</label>
          <input
            type="text"
            required
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            className="w-full border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-neutral-700 mb-1">
            Currency Prefix
          </label>
          <input
            type="text"
            required
            value={currencySymbol}
            onChange={(e) => setCurrencySymbol(e.target.value)}
            className="w-full border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-neutral-700 mb-1">Tagline</label>
          <input
            type="text"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            className="w-full border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-neutral-700 mb-1">
            Support Email
          </label>
          <input
            type="email"
            value={supportEmail}
            onChange={(e) => setSupportEmail(e.target.value)}
            className="w-full border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-neutral-700 mb-1">
            Support Phone
          </label>
          <input
            type="text"
            value={supportPhone}
            onChange={(e) => setSupportPhone(e.target.value)}
            className="w-full border border-neutral-300 px-3 py-2 text-sm tabular-nums"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-neutral-700 mb-1">
            Default COD Delivery Charge
          </label>
          <input
            type="number"
            min="0"
            value={defaultDeliveryCharge}
            onChange={(e) => setDefaultDeliveryCharge(e.target.value)}
            className="w-full border border-neutral-300 px-3 py-2 text-sm tabular-nums"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-neutral-700 mb-1">
            Free Delivery Threshold
          </label>
          <input
            type="number"
            min="0"
            value={freeDeliveryThreshold}
            onChange={(e) => setFreeDeliveryThreshold(e.target.value)}
            className="w-full border border-neutral-300 px-3 py-2 text-sm tabular-nums"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-neutral-700 mb-1">
            Top Announcement Bar Text
          </label>
          <input
            type="text"
            value={announcementText}
            onChange={(e) => setAnnouncementText(e.target.value)}
            className="w-full border border-neutral-300 px-3 py-2 text-sm"
          />
          <label className="inline-flex items-center gap-2 text-xs mt-2">
            <input
              type="checkbox"
              checked={announcementEnabled}
              onChange={(e) => setAnnouncementEnabled(e.target.checked)}
            />
            <span>Display announcement bar on storefront</span>
          </label>
        </div>

        {/* Browser Tab Favicon Customization */}
        <div className="sm:col-span-2 border-t border-neutral-200 pt-5 mt-2 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 border border-neutral-200 bg-neutral-50 flex items-center justify-center p-1.5">
                <img
                  src={previewSrc}
                  alt="Current site favicon preview"
                  className="w-6 h-6 object-contain"
                />
              </div>
              <div>
                <div className="text-xs font-semibold text-neutral-900">
                  Browser Favicon & Dynamic Bag Badge
                </div>
                <p className="text-[11px] text-neutral-500">
                  Shows live shopping bag item counts on the browser tab icon automatically.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-neutral-900 text-white text-xs font-medium cursor-pointer hover:bg-neutral-800">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingFavicon ? 'Uploading...' : 'Upload Icon'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploadingFavicon}
                  onChange={handleFaviconUpload}
                  className="hidden"
                />
              </label>
              {faviconUrl && (
                <button
                  type="button"
                  onClick={() => setFaviconUrl('')}
                  className="px-3 py-1.5 border border-neutral-300 text-xs text-neutral-700 hover:border-neutral-900"
                >
                  Reset Default
                </button>
              )}
            </div>
          </div>

          <input
            type="text"
            value={faviconUrl}
            onChange={(e) => setFaviconUrl(e.target.value)}
            placeholder="/favicon.svg (default AV monogram) or custom icon URL"
            className="w-full border border-neutral-300 px-3 py-2 text-xs font-mono"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="px-7 py-2.5 bg-neutral-900 text-white text-xs font-medium uppercase tracking-wider hover:bg-neutral-800"
      >
        {saving ? 'Saving...' : 'Save Store Settings'}
      </button>
    </form>
  );
}
