export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3003').replace(
  /\/+$/,
  '',
);
export const WS_URL = (process.env.NEXT_PUBLIC_WS_URL ?? 'ws://127.0.0.1:4003').replace(/\/+$/, '');
/** Server-side only: where server components fetch the API directly. */
export const API_URL = (process.env.API_URL ?? 'http://127.0.0.1:4003').replace(/\/+$/, '');

export const DEMO_PASSWORD = 'Demo@123';
export const DEMO_ACCOUNTS = [
  { key: 'manager', email: 'manager@binaya.demo' },
  { key: 'resident', email: 'resident@binaya.demo' },
  { key: 'tech', email: 'tech@binaya.demo' },
  { key: 'guard', email: 'guard@binaya.demo' },
  { key: 'admin', email: 'admin@binaya.demo' },
  { key: 'superadmin', email: 'superadmin@binaya.demo' },
  { key: 'resident2', email: 'resident2@binaya.demo' },
] as const;
