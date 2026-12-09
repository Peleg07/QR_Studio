'use client';
import Link from 'next/link';
import {useLocale,useTranslations} from 'next-intl';
import {ThemeSelect} from '@/components/theme';
import {LocaleSelect} from '@/components/locale';

export default function Home(){
  const t=useTranslations('home');const common=useTranslations('common');const locale=useLocale();
  return <main className="shell"><header className="nav"><Link className="brand" href={`/${locale}`}>▣ QR Studio</Link><nav aria-label="Main navigation"><Link href={`/${locale}/studio`}>{common('create')}</Link><Link href={`/${locale}/scanner`}>{common('scanner')}</Link><a href="#features">{common('features')}</a><Link href={`/${locale}/auth`}>{common('signIn')}</Link><LocaleSelect/><ThemeSelect/></nav></header><section className="hero"><span className="eyebrow">{t('eyebrow')}</span><h1>{t('title')}<br/><em>{t('accent')}</em></h1><p>{t('intro')}</p><div className="hero-actions"><Link className="button" href={`/${locale}/studio`}>{t('cta')} →</Link><a className="text-link" href="#features">{common('features')} ↓</a></div></section><section className="features" id="features"><article><span>01</span><h2>{t('makeTitle')}</h2><p>{t('makeText')}</p></article><article><span>02</span><h2>{t('shareTitle')}</h2><p>{t('shareText')}</p></article><article><span>03</span><h2>{t('privacyTitle')}</h2><p>{t('privacyText')}</p></article></section></main>;
}
