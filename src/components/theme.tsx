'use client';
import { ThemeProvider, useTheme } from 'next-themes';
import { useSyncExternalStore } from 'react';
import {useTranslations} from 'next-intl';

export function AppTheme({children}:{children:React.ReactNode}) { return <ThemeProvider attribute="class" defaultTheme="system" enableSystem>{children}</ThemeProvider>; }
export function ThemeSelect() {
  const {theme,setTheme} = useTheme();
  const t=useTranslations('common');
  const mounted=useSyncExternalStore(() => () => {}, () => true, () => false);
  return <label className="theme-control">{t('theme')} <select aria-label={t('theme')} value={mounted ? theme : 'system'} onChange={e => setTheme(e.target.value)}><option value="system">{t('system')}</option><option value="light">{t('light')}</option><option value="dark">{t('dark')}</option></select></label>;
}
