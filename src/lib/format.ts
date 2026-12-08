export function formatCurrency(
  value: number | string,
  currencySymbol = 'NPR '
): string {
  const num = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(num)) return `${currencySymbol}0`;
  return `${currencySymbol}${num.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getStatusBadgeClasses(status: string): string {
  switch (status) {
    case 'New':
      return 'text-amber-800 bg-amber-50 border-amber-200';
    case 'Confirmed':
      return 'text-sky-800 bg-sky-50 border-sky-200';
    case 'Processing':
      return 'text-indigo-800 bg-indigo-50 border-indigo-200';
    case 'Shipped':
      return 'text-violet-800 bg-violet-50 border-violet-200';
    case 'Delivered':
      return 'text-emerald-800 bg-emerald-50 border-emerald-200';
    case 'Cancelled':
      return 'text-red-800 bg-red-50 border-red-200';
    case 'Returned':
      return 'text-zinc-700 bg-zinc-100 border-zinc-300';
    default:
      return 'text-zinc-700 bg-zinc-100 border-zinc-200';
  }
}
