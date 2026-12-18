import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

// Next.js 16 renamed middleware to proxy. This one only negotiates the locale prefix.
export default createMiddleware(routing);

export const config = {
  // Skip the API rewrite, Next internals and files with an extension (sw.js, manifest, icons).
  matcher: '/((?!api|_next|_vercel|.*\\..*).*)',
};
