export type QRType = 'website' | 'image' | 'document' | 'wifi' | 'whatsapp' | 'vcard' | 'event' | 'social' | 'location' | 'email';
export type QRInput = { type: QRType; value: string; fields?: Record<string, string | boolean | undefined> };

export function normalizeHttpUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || (/^[a-z][\w+.-]*:/i.test(trimmed) && !/^https?:\/\//i.test(trimmed))) throw new Error('Enter an HTTP or HTTPS URL');
  const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname.includes('.')) throw new Error('Enter a valid website URL');
  return parsed.href;
}
export function escapeWifi(value: string): string { return value.replace(/([\\;,:" ])/g, '\\$1'); }
function escapeText(value: string): string { return value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1'); }
function field(input: QRInput, name: string): string { return String(input.fields?.[name] ?? '').trim(); }
function validateEmail(value: string): string { if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new Error('Enter a valid email address'); return value; }
function dateStamp(value: string, allDay: boolean): string { const date = new Date(value); if (Number.isNaN(date.getTime())) throw new Error('Enter a valid date'); return allDay ? date.toISOString().slice(0,10).replace(/-/g,'') : date.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''); }

export function encodePayload(input: QRInput): string {
  const value = input.value.trim();
  if (!value) throw new Error('Enter content to generate a QR code');
  switch (input.type) {
    case 'website': case 'image': case 'document': return normalizeHttpUrl(value);
    case 'social': {
      const destination = normalizeHttpUrl(value);
      const platform = field(input,'platform').toLowerCase();
      const hosts: Record<string,string[]> = {instagram:['instagram.com'],facebook:['facebook.com','fb.com'],tiktok:['tiktok.com'],linkedin:['linkedin.com'],youtube:['youtube.com','youtu.be'],x:['x.com','twitter.com'],telegram:['t.me','telegram.me'],snapchat:['snapchat.com']};
      if (platform && platform !== 'other' && !hosts[platform]) throw new Error('Choose a supported social platform');
      if (hosts[platform]) { const hostname = new URL(destination).hostname.toLowerCase(); if (!hosts[platform].some(host => hostname === host || hostname.endsWith(`.${host}`))) throw new Error(`Enter a ${platform} link`); }
      return destination;
    }
    case 'wifi': {
      const security = field(input, 'security') || 'nopass';
      if (!['WPA','WEP','nopass'].includes(security)) throw new Error('Invalid Wi-Fi security type');
      const password = field(input, 'password');
      if (security !== 'nopass' && !password) throw new Error('Enter the Wi-Fi password');
      return `WIFI:T:${security};S:${escapeWifi(value)};P:${escapeWifi(password)};H:${input.fields?.hidden === true};;`;
    }
    case 'whatsapp': {
      const country = field(input,'countryCode').replace(/\D/g,'');
      const local = value.replace(/\D/g,'').replace(/^0+/, '');
      const phone = `${country}${local}`;
      if (phone.length < 7 || phone.length > 15) throw new Error('Enter a valid international phone number');
      const message = field(input,'message');
      return `https://wa.me/${phone}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
    }
    case 'email': {
      const params = new URLSearchParams();
      if (field(input,'subject')) params.set('subject', field(input,'subject'));
      if (field(input,'body')) params.set('body', field(input,'body'));
      const query = params.toString();
      return `mailto:${validateEmail(value)}${query ? `?${query}` : ''}`;
    }
    case 'location': {
      if (field(input,'latitude') || field(input,'longitude')) {
        if (!field(input,'latitude') || !field(input,'longitude')) throw new Error('Enter both latitude and longitude');
        const lat = Number(field(input,'latitude')), lon = Number(field(input,'longitude'));
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error('Enter valid coordinates');
        return `geo:${lat},${lon}`;
      }
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(value)}`;
    }
    case 'vcard': {
      const last = field(input,'lastName');
      const lines = ['BEGIN:VCARD','VERSION:3.0',`N:${escapeText(last)};${escapeText(value)};;;`,`FN:${escapeText([value,last].filter(Boolean).join(' '))}`];
      const mappings: [string,string][] = [['company','ORG'],['title','TITLE'],['phone','TEL'],['email','EMAIL'],['website','URL']];
      for (const [key,label] of mappings) { const v = field(input,key); if (v) lines.push(`${label}:${key === 'website' ? normalizeHttpUrl(v) : escapeText(v)}`); }
      const street = field(input,'street'), city = field(input,'city'), country = field(input,'country');
      if (street || city || country) lines.push(`ADR:;;${escapeText(street)};${escapeText(city)};;;${escapeText(country)}`);
      return [...lines,'END:VCARD'].join('\r\n');
    }
    case 'event': {
      const start = field(input,'start'), end = field(input,'end'), allDay = input.fields?.allDay === true;
      const timeZone = field(input,'timeZone') || 'UTC';
      try { new Intl.DateTimeFormat('en-US',{timeZone}); } catch { throw new Error('Enter a valid time zone'); }
      const localDateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/;
      const local = localDateTime.test(start) && localDateTime.test(end);
      const from = local && !allDay ? start.replace(/[-:]/g,'').padEnd(15,'0') : dateStamp(start,allDay);
      const to = local && !allDay ? end.replace(/[-:]/g,'').padEnd(15,'0') : dateStamp(end,allDay);
      if (to <= from) throw new Error('End time must be after start time');
      const suffix = allDay ? ';VALUE=DATE' : local ? `;TZID=${timeZone}` : '';
      const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//QR Studio//EN','BEGIN:VEVENT',`DTSTART${suffix}:${from}`,`DTEND${suffix}:${to}`,`SUMMARY:${escapeText(value)}`];
      if (field(input,'location')) lines.push(`LOCATION:${escapeText(field(input,'location'))}`);
      if (field(input,'description')) lines.push(`DESCRIPTION:${escapeText(field(input,'description'))}`);
      return [...lines,'END:VEVENT','END:VCALENDAR'].join('\r\n');
    }
  }
}
