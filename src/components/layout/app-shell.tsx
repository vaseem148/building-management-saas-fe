'use client';

import {
  Building2Icon,
  BuildingIcon,
  CreditCardIcon,
  HomeIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  type LucideIcon,
  MegaphoneIcon,
  MenuIcon,
  PlusCircleIcon,
  QrCodeIcon,
  ScanLineIcon,
  ShieldCheckIcon,
  TicketIcon,
  WrenchIcon,
  XIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { type ReactNode, useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { NativeSelect } from '@/components/ui/input';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import type { Role, User } from '@/lib/api/types';
import { useAuth, useMe } from '@/lib/auth/auth-provider';
import { useTowerScope } from '@/lib/hooks/use-tower-scope';
import { AREA_ROLES, homeFor, isManager } from '@/lib/roles';
import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';
import { LiveIndicator, LocaleSwitcher, ThemeToggle } from './controls';
import { Logo } from './logo';

type NavKey =
  | 'dashboard'
  | 'tickets'
  | 'units'
  | 'notices'
  | 'visitors'
  | 'billing'
  | 'gate'
  | 'jobs'
  | 'home'
  | 'report'
  | 'passes'
  | 'organizations';

interface NavItem {
  href: string;
  key: NavKey;
  icon: LucideIcon;
  exact?: boolean;
}

function navFor(role: Role): NavItem[] {
  switch (role) {
    case 'super_admin':
      return [{ href: '/admin', key: 'organizations', icon: BuildingIcon, exact: true }];
    case 'org_admin':
    case 'property_manager':
      return [
        { href: '/manage', key: 'dashboard', icon: LayoutDashboardIcon, exact: true },
        { href: '/manage/tickets', key: 'tickets', icon: TicketIcon },
        { href: '/manage/units', key: 'units', icon: Building2Icon },
        { href: '/manage/notices', key: 'notices', icon: MegaphoneIcon },
        { href: '/manage/visitors', key: 'visitors', icon: ShieldCheckIcon },
        { href: '/gate', key: 'gate', icon: ScanLineIcon },
        ...(role === 'org_admin'
          ? [{ href: '/manage/billing', key: 'billing' as const, icon: CreditCardIcon }]
          : []),
      ];
    case 'technician':
      return [{ href: '/tech', key: 'jobs', icon: WrenchIcon, exact: true }];
    case 'security_guard':
      return [{ href: '/gate', key: 'gate', icon: ScanLineIcon, exact: true }];
    case 'resident':
      return [
        { href: '/home', key: 'home', icon: HomeIcon, exact: true },
        { href: '/home/report', key: 'report', icon: PlusCircleIcon },
        { href: '/home/passes', key: 'passes', icon: QrCodeIcon },
        { href: '/home/notices', key: 'notices', icon: MegaphoneIcon },
      ];
  }
}

const isActive = (pathname: string, item: NavItem) =>
  item.exact ? pathname === item.href : pathname.startsWith(item.href);

/**
 * Signed-in chrome. Managers and the platform admin get a console with a sidebar; residents,
 * technicians and guards get a mobile-first app with a bottom tab bar.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const area = pathname.split('/')[1] ?? '';
  const user = auth.status === 'authenticated' ? auth.user : null;
  const allowed = user ? (AREA_ROLES[area]?.includes(user.role) ?? false) : false;

  useEffect(() => {
    if (auth.status === 'anonymous') {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    } else if (user && !allowed) {
      router.replace(homeFor(user.role));
    }
  }, [auth.status, user, allowed, pathname, router]);

  if (!user || !allowed) {
    return (
      <div className="grid min-h-dvh grid-cols-1 place-items-center" aria-busy="true">
        <div className="flex flex-col items-center gap-4">
          <Logo withText={false} className="animate-pulse" />
        </div>
      </div>
    );
  }

  const items = navFor(user.role);
  const console = isManager(user.role) || user.role === 'super_admin';
  return console ? (
    <ConsoleLayout user={user} items={items} pathname={pathname}>
      {children}
    </ConsoleLayout>
  ) : (
    <MobileLayout user={user} items={items} pathname={pathname}>
      {children}
    </MobileLayout>
  );
}

function NavLinks({
  items,
  pathname,
  onNavigate,
}: {
  items: NavItem[];
  pathname: string;
  onNavigate?: () => void;
}) {
  const t = useTranslations('nav');
  return (
    <nav className="grid grid-cols-1 gap-1">
      {items.map((item) => {
        const active = isActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
              active && 'bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary',
            )}
          >
            <item.icon className="size-4" aria-hidden />
            {t(item.key)}
          </Link>
        );
      })}
    </nav>
  );
}

function TowerSwitcher({ className }: { className?: string }) {
  const t = useTranslations('common');
  const { towerId, setTowerId, towers, nameOf } = useTowerScope();
  if (towers.length < 2) return null;
  return (
    <NativeSelect
      aria-label={t('allTowers')}
      className={className}
      value={towerId}
      onChange={(event) => setTowerId(event.target.value)}
    >
      <option value="">{t('allTowers')}</option>
      {towers.map((tower) => (
        <option key={tower.id} value={tower.id}>
          {nameOf(tower)}
        </option>
      ))}
    </NativeSelect>
  );
}

function UserMenu({ user }: { user: User }) {
  const t = useTranslations('common');
  const tr = useTranslations('roles');
  const { logout } = useAuth();
  const router = useRouter();
  const me = useMe();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label={user.name}>
          <span className="grid size-8 grid-cols-1 place-items-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
            {initials(user.name)}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>
          <p className="truncate font-medium">{user.name}</p>
          <p className="truncate text-xs font-normal text-muted-foreground">{user.email}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone="primary">{tr(user.role)}</Badge>
            {me.data?.organization ? <Badge>{me.data.organization.name}</Badge> : null}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            void logout().then(() => router.replace('/'));
          }}
        >
          <LogOutIcon className="size-4" aria-hidden />
          {t('signOut')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function HeaderControls({ user }: { user: User }) {
  return (
    <div className="flex items-center gap-1 sm:gap-2">
      <LiveIndicator className="hidden sm:inline-flex" />
      <LocaleSwitcher />
      <ThemeToggle />
      <UserMenu user={user} />
    </div>
  );
}

function ConsoleLayout({
  user,
  items,
  pathname,
  children,
}: {
  user: User;
  items: NavItem[];
  pathname: string;
  children: ReactNode;
}) {
  const t = useTranslations('common');
  const tr = useTranslations('roles');
  const me = useMe();
  const [open, setOpen] = useState(false);
  const sidebar = (onNavigate?: () => void) => (
    <>
      <div className="flex h-16 items-center px-5">
        <Link href={homeFor(user.role)} onClick={onNavigate}>
          <Logo />
        </Link>
      </div>
      {isManager(user.role) ? (
        <div className="px-3 pb-3">
          <TowerSwitcher className="h-9 text-sm" />
        </div>
      ) : null}
      <div className="flex-1 overflow-y-auto px-3">
        <NavLinks items={items} pathname={pathname} onNavigate={onNavigate} />
      </div>
      <div className="m-3 rounded-xl border bg-background/60 p-3">
        <p className="truncate text-sm font-medium">{me.data?.organization?.name ?? 'Binaya'}</p>
        <p className="truncate text-xs text-muted-foreground">{tr(user.role)}</p>
      </div>
    </>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2"
      >
        {t('skipToContent')}
      </a>
      <aside className="hidden border-e bg-sidebar lg:block">
        <div className="sticky top-0 flex h-dvh flex-col">{sidebar()}</div>
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur-md lg:px-8">
          <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
            <DialogPrimitive.Trigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t('menu')}>
                <MenuIcon aria-hidden />
              </Button>
            </DialogPrimitive.Trigger>
            <DialogPrimitive.Portal>
              <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
              <DialogPrimitive.Content className="fixed inset-y-0 start-0 z-50 flex w-72 flex-col border-e bg-sidebar shadow-xl data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0">
                <DialogPrimitive.Title className="sr-only">{t('menu')}</DialogPrimitive.Title>
                <DialogPrimitive.Close className="absolute end-3 top-4 rounded-full p-1.5 text-muted-foreground hover:bg-muted">
                  <XIcon className="size-4" aria-hidden />
                  <span className="sr-only">{t('close')}</span>
                </DialogPrimitive.Close>
                {sidebar(() => setOpen(false))}
              </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
          </DialogPrimitive.Root>
          <Link href={homeFor(user.role)} className="lg:hidden">
            <Logo withText={false} />
          </Link>
          <div className="flex-1" />
          <HeaderControls user={user} />
        </header>
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

function MobileLayout({
  user,
  items,
  pathname,
  children,
}: {
  user: User;
  items: NavItem[];
  pathname: string;
  children: ReactNode;
}) {
  const t = useTranslations('nav');
  const tabs = items.length > 1;
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center gap-4 px-4">
          <Link href={homeFor(user.role)}>
            <Logo />
          </Link>
          {tabs ? (
            <nav className="hidden items-center gap-1 md:flex">
              {items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive(pathname, item) ? 'page' : undefined}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground',
                    isActive(pathname, item) && 'bg-primary/10 text-primary',
                  )}
                >
                  {t(item.key)}
                </Link>
              ))}
            </nav>
          ) : null}
          <div className="flex-1" />
          <HeaderControls user={user} />
        </div>
      </header>
      <main
        id="main"
        className={cn('mx-auto w-full max-w-5xl flex-1 px-4 py-6', tabs && 'pb-28 md:pb-10')}
      >
        {children}
      </main>
      {tabs ? (
        <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
          <div
            className="mx-auto grid max-w-md grid-cols-1"
            style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}
          >
            {items.map((item) => {
              const active = isActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-muted-foreground',
                    active && 'text-primary',
                  )}
                >
                  <item.icon className="size-5" aria-hidden />
                  {t(item.key)}
                </Link>
              );
            })}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
