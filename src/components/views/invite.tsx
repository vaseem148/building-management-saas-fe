'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { Loader2Icon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { LocaleSwitcher, ThemeToggle } from '@/components/layout/controls';
import { Logo } from '@/components/layout/logo';
import { EmptyState, LoadingBlock, QueryView } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { Link, useRouter } from '@/i18n/navigation';
import { ApiError, api } from '@/lib/api/client';
import type { AuthSession, InviteInfo } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-provider';

/** A resident accepting the invite their property manager sent. */
export function InviteView({ token }: { token: string }) {
  const t = useTranslations('invite');
  const tc = useTranslations('common');
  const tl = useTranslations('login');
  const locale = useLocale();
  const router = useRouter();
  const { startSession } = useAuth();
  const [password, setPassword] = useState('');
  const info = useQuery({
    queryKey: ['invite', token],
    queryFn: () => api<InviteInfo>(`/auth/invites/${token}`),
  });
  const accept = useMutation({
    mutationFn: () =>
      api<AuthSession>(`/auth/invites/${token}/accept`, { method: 'POST', body: { password } }),
    onSuccess: (session) => {
      startSession(session);
      router.replace('/home');
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    accept.mutate();
  }

  return (
    <div className="flex min-h-dvh flex-col bg-grid">
      <header className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4">
        <Link href="/">
          <Logo />
        </Link>
        <div className="flex items-center gap-1">
          <LocaleSwitcher />
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <QueryView query={info} loading={<LoadingBlock rows={3} />}>
          {(invite) =>
            invite.expired ? (
              <EmptyState title={t('expired')} />
            ) : (
              <div className="rounded-2xl border bg-card p-6 shadow-xl shadow-slate-900/5">
                <h1 className="font-display text-2xl font-semibold tracking-tight">
                  {t('title', { organization: invite.organization })}
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  {t('subtitle', {
                    name: invite.name,
                    relation: t(`relation.${invite.relation === 'owner' ? 'owner' : 'tenant'}`),
                    unit: invite.unitNumber,
                    tower: locale === 'ar' ? invite.towerNameAr : invite.towerName,
                  })}
                </p>
                <form className="mt-6 grid grid-cols-1 gap-4" onSubmit={submit}>
                  <Field label={tl('email')} htmlFor="invite-email">
                    <Input id="invite-email" value={invite.email} disabled dir="ltr" />
                  </Field>
                  <Field
                    label={t('password')}
                    htmlFor="invite-password"
                    hint={t('passwordHint')}
                    error={accept.error instanceof ApiError ? accept.error.message : undefined}
                  >
                    <Input
                      id="invite-password"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      required
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      dir="ltr"
                    />
                  </Field>
                  <Button type="submit" size="lg" disabled={accept.isPending}>
                    {accept.isPending ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
                    {t('accept')}
                  </Button>
                </form>
              </div>
            )
          }
        </QueryView>
        {info.isError ? (
          <p className="mt-4 text-center text-sm">
            <Link href="/" className="text-primary hover:underline">
              {tc('goHome')}
            </Link>
          </p>
        ) : null}
      </main>
    </div>
  );
}
