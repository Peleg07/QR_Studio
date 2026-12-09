'use client';
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {useLocale,useTranslations} from 'next-intl';
import type {IScannerControls} from '@zxing/browser';
import {ThemeSelect} from '@/components/theme';
import {LocaleSelect} from '@/components/locale';

function safeLink(value:string):string|null{try{const url=new URL(value);return ['https:','http:','mailto:'].includes(url.protocol)?url.href:null;}catch{return null;}}
export default function Scanner(){
  const t=useTranslations('scanner');const common=useTranslations('common');const locale=useLocale();
  const video=useRef<HTMLVideoElement>(null);const controls=useRef<IScannerControls|null>(null);
  const [result,setResult]=useState('');const [error,setError]=useState('');const [active,setActive]=useState(false);
  useEffect(()=>()=>controls.current?.stop(),[]);
  async function start(){setError('');try{const {BrowserQRCodeReader}=await import('@zxing/browser');const reader=new BrowserQRCodeReader();if(!video.current)return;controls.current=await reader.decodeFromConstraints({video:{facingMode:'environment'}},video.current,decoded=>{if(decoded){setResult(decoded.getText());controls.current?.stop();setActive(false);}});setActive(true);}catch{setError(t('unavailable'));}}
  function stop(){controls.current?.stop();controls.current=null;setActive(false);}
  async function scanFile(file:File){setError('');setResult('');if(!file.type.startsWith('image/')){setError(t('badImage'));return;}const url=URL.createObjectURL(file);try{const {BrowserQRCodeReader}=await import('@zxing/browser');setResult((await new BrowserQRCodeReader().decodeFromImageUrl(url)).getText());}catch{setError(t('notFound'));}finally{URL.revokeObjectURL(url);}}
  const link=safeLink(result);
  return <main className="shell"><header className="nav"><Link href={`/${locale}`} className="brand">▣ QR Studio</Link><nav><Link href={`/${locale}/studio`}>{common('create')}</Link><LocaleSelect/><ThemeSelect/></nav></header><section className="scanner panel"><span className="eyebrow">{t('eyebrow')}</span><h1>{t('title')}</h1><p>{t('intro')}</p><video ref={video} muted playsInline className="scanner-video" aria-label={t('camera')}/><div className="scanner-actions"><button className="button" onClick={active?stop:start}>{active?t('stop'):t('start')}</button><label className="button file-button">{t('choose')}<input type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0];if(file)void scanFile(file);}}/></label></div><div className="drop-zone" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const file=e.dataTransfer.files[0];if(file)void scanFile(file);}}>{t('drop')}</div>{error&&<p role="alert">{error}</p>}{result&&<section className="scan-result"><h2>{t('result')}</h2><pre dir="auto">{result}</pre><button onClick={()=>void navigator.clipboard.writeText(result)}>{t('copy')}</button>{link&&<a href={link} target="_blank" rel="noopener noreferrer">{t('open')} ↗</a>}</section>}</section></main>;
}
