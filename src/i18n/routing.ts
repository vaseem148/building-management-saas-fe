import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['en', 'ar'],
  defaultLocale: 'en',
  // English unless the address asks for Arabic: the language of the browser does not decide.
  localeDetection: false,
});

export type Locale = (typeof routing.locales)[number];

export const directionOf = (locale: string): 'rtl' | 'ltr' => (locale === 'ar' ? 'rtl' : 'ltr');
