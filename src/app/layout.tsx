import type { Metadata } from 'next';
import './style.css';
import { AppTheme } from '@/components/theme';
import { BaseLocaleProvider } from '@/components/locale';

export const metadata: Metadata = { title: 'QR Studio', description: 'Create and download QR codes for free.' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><body><AppTheme><BaseLocaleProvider>{children}</BaseLocaleProvider></AppTheme></body></html>;
}
