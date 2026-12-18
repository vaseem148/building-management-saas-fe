import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import type en from '../../messages/en.json';
import { routing } from './routing';

type NavKey = keyof (typeof en)['nav'];

/** `<title>` for a signed-in page, from the navigation labels. */
export async function navTitle(
  params: Promise<{ locale: string }>,
  key: NavKey,
): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale,
    namespace: 'nav',
  });
  return { title: t(key) };
}
