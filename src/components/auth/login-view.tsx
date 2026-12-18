'use client';

import { Loader2Icon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useState } from 'react';
import { LocaleSwitcher, ThemeToggle } from '@/components/layout/controls';
import { Logo } from '@/components/layout/logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { Link, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth/auth-provider';
import { homeFor } from '@/lib/roles';
import { DemoLogin } from './demo-login';

/** A same-site path from ?next=, never an absolute URL. */
function nextPath(): string | null {
  const next = new URLSearchParams(window.location.search).get('next');
  return next && next.startsWith('/') && !next.startsWith('//') ? next : null;
}

export function LoginView() {
  const t = useTranslations('login');
  const auth = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const signedIn = auth.status === 'authenticated' ? auth.user : null;
  useEffect(() => {
    if (signedIn) router.replace(nextPath() ?? homeFor(signedIn.role));
  }, [signedIn, router]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      await auth.login(email, password);
    } catch {
      setError(t('failed'));
      setPending(false);
    }
  }

  return (
    <div className="relative flex min-h-dvh flex-col bg-grid">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4">
        <Link href="/">
          <Logo />
        </Link>
        <div className="flex items-center gap-1">
          <LocaleSwitcher />
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 items-center gap-10 px-4 py-10 lg:grid-cols-2">
        <div className="rounded-2xl border bg-card p-6 shadow-xl shadow-slate-900/5 sm:p-8">
          <h1 className="font-display text-2xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('subtitle')}</p>
          <form className="mt-6 grid grid-cols-1 gap-4" onSubmit={(event) => void onSubmit(event)}>
            <Field label={t('email')} htmlFor="email">
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                dir="ltr"
              />
            </Field>
            <Field label={t('password')} htmlFor="password" error={error || undefined}>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                dir="ltr"
              />
            </Field>
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
              {t('submit')}
            </Button>
          </form>
        </div>
        <div>
          <h2 className="mb-1 text-sm font-semibold">{t('demoTitle')}</h2>
          <p className="mb-4 text-sm text-muted-foreground">Demo@123</p>
          <DemoLogin compact />
        </div>
      </main>
    </div>
  );
}
