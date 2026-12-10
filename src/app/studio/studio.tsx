'use client';
import { useEffect, useState } from 'react';
import { encodePayload, type QRType } from '@/lib/qr/payload';
import type { SavedQR } from '@/lib/storage/local';
import { colorPresets, contrastRatio } from '@/lib/qr/presets';
import { useTranslations } from 'next-intl';
import { Globe2 } from 'lucide-react';
import { ContentTypeCombobox } from './content-type-combobox';

const types: QRType[] = ['website','wifi','whatsapp','email','location','social','vcard','event','image','document'];
const extra: Partial<Record<QRType, { key: string; label: string; type?: string }[]>> = {
  wifi: [{key:'security',label:'Security type'},{key:'password',label:'Password'}],
  whatsapp: [{key:'countryCode',label:'Country code'},{key:'message',label:'Message'}],
  email: [{key:'subject',label:'Subject'},{key:'body',label:'Message'}],
  location: [{key:'latitude',label:'Latitude'},{key:'longitude',label:'Longitude'}],
  vcard: [{key:'lastName',label:'Last name'},{key:'company',label:'Company'},{key:'title',label:'Job title'},{key:'phone',label:'Phone'},{key:'email',label:'Email'},{key:'website',label:'Website'},{key:'street',label:'Street'},{key:'city',label:'City'},{key:'country',label:'Country'}],
  event: [{key:'start',label:'Start',type:'datetime-local'},{key:'end',label:'End',type:'datetime-local'},{key:'timeZone',label:'Time zone'},{key:'location',label:'Location'},{key:'description',label:'Description'}],
  social: [{key:'platform',label:'Platform'}]
};
export default function Studio() {
  const t = useTranslations('studio');
  const [type,setType] = useState<QRType>('website');
  const [value,setValue] = useState('https://example.com');
  const [fields,setFields] = useState<Record<string,string | boolean>>({security:'nopass',timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone});
  const [foreground,setForeground] = useState('#18233b');
  const [background,setBackground] = useState('#ffffff');
  const [size,setSize] = useState(1024);
  const [dataUrl,setDataUrl] = useState('');
  const [svg,setSvg] = useState('');
  const [error,setError] = useState('');
  const [scanStatus,setScanStatus] = useState<'checking'|'ready'|'invalid'>('checking');
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const payload = encodePayload({type,value,fields});
        const QRCode = await import('qrcode');
        const options = {width:size,margin:4,color:{dark:foreground,light:background},errorCorrectionLevel:'M' as const};
        const [png,vector] = await Promise.all([QRCode.toDataURL(payload,options),QRCode.toString(payload,{...options,type:'svg'})]);
        if (!cancelled) {setDataUrl(png);setSvg(vector);setError('');setScanStatus('checking');}
        const { BrowserQRCodeReader } = await import('@zxing/browser');
        const { DecodeHintType } = await import('@zxing/library');
        const decoded = await new BrowserQRCodeReader(new Map([[DecodeHintType.PURE_BARCODE,true]])).decodeFromImageUrl(png);
        if (!cancelled) setScanStatus(decoded.getText() === payload ? 'ready' : 'invalid');
      } catch (cause) {if (!cancelled) {setDataUrl('');setSvg('');setScanStatus('invalid');setError(cause instanceof Error ? cause.message : 'Invalid content');}}
    },180);
    return () => {cancelled = true;window.clearTimeout(timer);};
  },[type,value,fields,foreground,background,size]);
  function saveBlob(blob: Blob, extension: string) { const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `qr-studio.${extension}`; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url),1000); }
  async function exportFile(format: 'png'|'jpg'|'svg'|'pdf') {
    if (!dataUrl || scanStatus !== 'ready') return;
    if (format === 'png') { const response = await fetch(dataUrl); saveBlob(await response.blob(),'png'); return; }
    if (format === 'svg') { saveBlob(new Blob([svg],{type:'image/svg+xml'}),'svg'); return; }
    if (format === 'pdf') { const {jsPDF} = await import('jspdf'); const pdf = new jsPDF({unit:'mm',format:[100,100]}); pdf.addImage(dataUrl,'PNG',5,5,90,90); pdf.save('qr-studio.pdf'); return; }
    const image = new Image(); image.src = dataUrl; await image.decode(); const canvas = document.createElement('canvas'); canvas.width = size;canvas.height = size; const ctx = canvas.getContext('2d'); if (!ctx) return; ctx.fillStyle = background;ctx.fillRect(0,0,size,size);ctx.drawImage(image,0,0); const blob = await new Promise<Blob|null>(resolve => canvas.toBlob(resolve,'image/jpeg',.92)); if (blob) saveBlob(blob,'jpg');
  }
  return <main className="shell"><div className="workspace"><section className="panel"><span className="eyebrow">{t('eyebrow')}</span><h1>{t('title')}</h1><p>{t('intro')}</p><label htmlFor="type">{t('type')}</label><ContentTypeCombobox types={types} value={type} label={type=>t(type)} onChange={next=>{setType(next);setValue('');setFields({security:'nopass',timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone});}}/>{(type === 'image' || type === 'document') && <p role="note">{t('hosted')}</p>}<label htmlFor="content">{t(type)}</label>{type==='website'?<div className="studio-url-field"><Globe2 size={19} aria-hidden="true"/><input id="content" type="url" inputMode="url" autoComplete="url" value={value} onChange={e=>setValue(e.target.value)} placeholder="https://example.com" /></div>:<input id="content" value={value} onChange={e => setValue(e.target.value)} />}{extra[type]?.map(({key,type:inputType}) => <div key={key}><label htmlFor={key}>{t(key === 'title' ? 'jobTitle' : key === 'email' ? 'emailField' : key)}</label>{key === 'security' ? <select id={key} value={String(fields[key] ?? 'nopass')} onChange={e => setFields({...fields,[key]:e.target.value})}><option value="nopass">Open</option><option value="WPA">WPA/WPA2</option><option value="WEP">WEP</option></select> : key === 'platform' ? <select id={key} value={String(fields[key] ?? 'other')} onChange={e => setFields({...fields,[key]:e.target.value})}>{['instagram','facebook','tiktok','linkedin','youtube','x','telegram','snapchat','other'].map(platform => <option key={platform} value={platform}>{platform}</option>)}</select> : <input id={key} type={inputType ?? 'text'} value={String(fields[key] ?? '')} onChange={e => setFields({...fields,[key]:e.target.value})} />}</div>)}{type === 'wifi' && <label><input type="checkbox" checked={fields.hidden === true} onChange={e => setFields({...fields,hidden:e.target.checked})} /> {t('hidden')}</label>}{type === 'event' && <label><input type="checkbox" checked={fields.allDay === true} onChange={e => setFields({...fields,allDay:e.target.checked})} /> {t('allDay')}</label>}<h2>{t('design')}</h2><div className="preset-grid" aria-label="Color presets">{colorPresets.map(preset => <button key={preset.name} onClick={() => {setForeground(preset.foreground);setBackground(preset.background);}} style={{background:preset.background,color:preset.foreground}}>{preset.name}</button>)}</div>{contrastRatio(foreground,background) < 4.5 && <p role="alert">{t('lowContrast')}</p>}<div className="colors"><label>{t('foreground')}<input type="color" value={foreground} onChange={e => setForeground(e.target.value)} /></label><label>{t('background')}<input type="color" value={background} onChange={e => setBackground(e.target.value)} /></label></div><label htmlFor="size">{t('size')}</label><select id="size" value={size} onChange={e => setSize(Number(e.target.value))}>{[512,1024,2048,4096].map(n => <option key={n} value={n}>{n} × {n}</option>)}</select></section><aside className="preview panel"><span className="eyebrow">{t('preview')}</span><div className="qrbox">{dataUrl ? <img src={dataUrl} alt="Generated QR code" width="320" height="320" /> : <p>{error || t('enter')}</p>}</div><p className="status" role="status">{error || (scanStatus === 'ready' ? t('ready') : scanStatus === 'checking' ? t('checking') : t('undecodable'))}</p><div className="export-actions">{(['png','jpg','svg','pdf'] as const).map(format => <button key={format} className="button" disabled={!dataUrl || scanStatus !== 'ready'} onClick={() => void exportFile(format)}>{format.toUpperCase()}</button>)}</div></aside></div><LocalLibrary current={{type,value,fields,foreground,background}} canSave={scanStatus === 'ready'} onLoad={saved => {setType(saved.type);setValue(saved.value);setFields(saved.fields);setForeground(saved.foreground);setBackground(saved.background);}} /></main>;
}

function LocalLibrary({current,canSave,onLoad}:{current:Omit<SavedQR,'id'|'favorite'|'createdAt'>;canSave:boolean;onLoad:(saved:SavedQR)=>void}) {
  const t=useTranslations('studio');
  const [items,setItems] = useState<SavedQR[]>([]);
  const [message,setMessage] = useState('');
  async function refresh() { const {localDB} = await import('@/lib/storage/local'); setItems(await localDB.designs.orderBy('createdAt').reverse().toArray()); }
  useEffect(() => { const timer=window.setTimeout(() => {void refresh();},0);return () => window.clearTimeout(timer); }, []);
  async function save() {
    if (!canSave) return;
    if (current.type === 'wifi') {setMessage(t('wifiNoSave'));return;}
    const {localDB} = await import('@/lib/storage/local');
    await localDB.designs.add({...current,favorite:false,createdAt:Date.now()});
    setMessage(t('saveDone'));await refresh();
  }
  async function saveToAccount() {
    if (!canSave) return;
    if (current.type === 'wifi') { setMessage('Wi-Fi credentials cannot be saved to your account.'); return; }
    setMessage('Saving to your account…');
    try {
      const response = await fetch('/api/qr-codes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(current)});
      const result = await response.json() as {error?:string};
      setMessage(response.ok ? 'Saved to your account. View it in Profile.' : (result.error ?? 'Unable to save QR.'));
    } catch { setMessage('Unable to reach cloud storage. Try again.'); }
  }
  async function toggle(item:SavedQR) { if (!item.id) return; const {localDB} = await import('@/lib/storage/local'); await localDB.designs.update(item.id,{favorite:!item.favorite});await refresh(); }
  async function remove(item:SavedQR) { if (!item.id) return; const {localDB} = await import('@/lib/storage/local');await localDB.designs.delete(item.id);await refresh(); }
  return <section className="panel library"><h2>{t('saved')}</h2><p>{t('savedIntro')}</p><div className="library-actions"><button className="button" disabled={!canSave} onClick={() => void save()}>{t('save')}</button><button className="button button-dark" disabled={!canSave} onClick={() => void saveToAccount()}>Save to account</button></div><p role="status">{message}</p>{items.length === 0 ? <p>{t('empty')}</p> : <ul>{items.map(item => <li key={item.id}><span>{item.type}: {item.value}</span><div><button onClick={() => onLoad(item)}>{t('open')}</button><button onClick={() => void toggle(item)} aria-label={item.favorite ? t('removeFavorite') : t('addFavorite')}>{item.favorite ? '★' : '☆'}</button><button onClick={() => void remove(item)}>{t('delete')}</button></div></li>)}</ul>}</section>;
}
