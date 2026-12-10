'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

export default function Home() {
  const t = useTranslations('home');
  const common = useTranslations('common');
  const [sampleQR, setSampleQR] = useState('');

  useEffect(() => {
    let active = true;
    void import('qrcode').then(({ default: QRCode }) =>
      QRCode.toDataURL('https://qr-studio.pelegl-dev.workers.dev/', {
        width: 640, margin: 3, errorCorrectionLevel: 'M',
        color: { dark: '#161b36', light: '#ffffff' },
      })
    ).then(url => { if (active) setSampleQR(url); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const targets = document.querySelectorAll<HTMLElement>('[data-reveal]');
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.remove('reveal-pending');
        entry.target.classList.add('reveal-visible');
        observer.unobserve(entry.target);
      }
    }, {threshold:0.08,rootMargin:'0px 0px -35px 0px'});
    targets.forEach(target => {target.classList.add('reveal-pending');observer.observe(target);});
    return () => {observer.disconnect();targets.forEach(target => target.classList.remove('reveal-pending'));};
  }, []);

  return <main>
    <section className="home-hero shell">
      <div className="hero-glow" aria-hidden="true" />
      <div className="hero-content">
        <span className="hero-badge"><span className="badge-dot" /> {t('eyebrow')}</span>
        <h1>{t('title')}<br /><em>{t('accent')}</em></h1>
        <p>{t('intro')}</p>
        <div className="hero-actions">
          <Link className="button button-dark" href="/en/studio">{t('cta')} <span aria-hidden="true">↗</span></Link>
          <Link className="hero-secondary" href="/en/scanner">{common('scanner')} <span aria-hidden="true">→</span></Link>
        </div>
        <div className="hero-footnote">No sign-up · Made in your browser · Ready to download</div>
      </div>
      <div className="product-frame" data-reveal aria-label="Preview of a real QR code">
        <div className="frame-top"><span className="frame-dots" aria-hidden="true"><i /><i /><i /></span><span>QR Studio / {common('create')}</span><span className="frame-live"><span className="badge-dot" /> Live</span></div>
        <div className="frame-body"><div className="frame-settings">
          <span className="frame-kicker">CREATE SOMETHING SHAREABLE</span>
          <h2>Your idea. One scan away.</h2>
          <p>{t('makeText')}</p>
          <div className="frame-field"><small>DESTINATION URL</small><span>qr-studio.pelegl-dev.workers.dev</span></div>
          <div className="frame-swatches" aria-hidden="true"><i /><i /><i /><i /></div>
          <Link href="/en/studio" className="frame-cta">{t('cta')} <span aria-hidden="true">↗</span></Link>
        </div><div className="frame-preview"><div className="frame-qr-card">{sampleQR && <img src={sampleQR} width="240" height="240" alt="Real QR code linking to QR Studio" />}<strong>QR Studio</strong><span>Scan to explore</span></div><span className="frame-ready"><span className="badge-dot" /> Ready to scan</span></div></div></div>
    </section>
    <section className="home-features shell" id="features"><div className="section-heading" data-reveal><span className="eyebrow">{common('features')}</span><h2>Everything you need to connect.</h2><p>Create, customize, and share in one focused workspace.</p></div><div className="features">
      <article data-reveal><span className="feature-icon">✦</span><span className="feature-number">01 / CREATE</span><h3>{t('makeTitle')}</h3><p>{t('makeText')}</p></article>
      <article data-reveal><span className="feature-icon">↗</span><span className="feature-number">02 / SHARE</span><h3>{t('shareTitle')}</h3><p>{t('shareText')}</p></article>
      <article data-reveal><span className="feature-icon">◇</span><span className="feature-number">03 / PRIVATE</span><h3>{t('privacyTitle')}</h3><p>{t('privacyText')}</p></article>
    </div></section>
    <section className="home-cta shell" data-reveal><div><span className="eyebrow">QR STUDIO</span><h2>Ready to make your next connection?</h2><p>Create a real, scannable QR code in seconds.</p></div><Link className="button button-dark" href="/en/studio">{t('cta')} ↗</Link></section>
  </main>;
}
