'use client';

import { ErrorState } from '@/components/states';

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-4 py-16">
      <ErrorState onRetry={reset} />
    </main>
  );
}
