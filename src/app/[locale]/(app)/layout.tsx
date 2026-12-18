import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';

/** Everything behind sign-in. The shell checks the session and the role for each area. */
export default function SignedInLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
