'use client';

import { useQuery } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/** Renders `value` as an SVG QR code (dark modules on white, so it scans in dark mode too). */
export function QrCode({
  value,
  label,
  size = 200,
  className,
}: {
  value: string;
  label: string;
  size?: number;
  className?: string;
}) {
  const svg = useQuery({
    queryKey: ['qr', value],
    queryFn: () =>
      QRCode.toString(value, {
        type: 'svg',
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#0f172a', light: '#ffffff' },
      }),
    staleTime: Infinity,
    networkMode: 'always',
  });
  if (!svg.data) return <Skeleton className={className} style={{ width: size, height: size }} />;
  return (
    <div
      role="img"
      aria-label={label}
      className={cn('overflow-hidden rounded-lg bg-white p-2 [&>svg]:size-full', className)}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: svg.data }}
    />
  );
}
