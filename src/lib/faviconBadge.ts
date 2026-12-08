const DEFAULT_FAVICON = '/favicon.svg';

function setLinkHref(href: string) {
  let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = href;
}

export function applyDynamicFavicon(baseIconUrl: string | null | undefined, bagCount: number) {
  const safeBase = baseIconUrl && baseIconUrl.trim() ? baseIconUrl.trim() : DEFAULT_FAVICON;

  if (bagCount <= 0) {
    setLinkHref(safeBase);
    return;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    setLinkHref(safeBase);
    return;
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx.clearRect(0, 0, 64, 64);
    ctx.drawImage(img, 0, 0, 64, 64);

    // Draw crisp cobalt bag-count badge in top-right corner
    const label = bagCount > 9 ? '9+' : String(bagCount);
    ctx.fillStyle = '#2563EB';
    ctx.beginPath();
    ctx.arc(48, 16, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 3;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 48, 17);

    try {
      setLinkHref(canvas.toDataURL('image/png'));
    } catch {
      setLinkHref(safeBase);
    }
  };
  img.onerror = () => {
    setLinkHref(safeBase);
  };
  img.src = safeBase;
}
