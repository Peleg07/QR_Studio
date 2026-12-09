import type { Metadata } from 'next';
import './style.css';
import { AppTheme } from '@/components/theme';
import { BaseLocaleProvider } from '@/components/locale';
import { SiteHeader } from '@/components/site-header';

export const metadata: Metadata = { title: 'QR Studio', description: 'Create and download QR codes for free.' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><body><AppTheme><BaseLocaleProvider><SiteHeader />{children}</BaseLocaleProvider></AppTheme></body></html>;
}
