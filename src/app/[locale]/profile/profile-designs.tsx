'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { encodePayload, type QRType } from '@/lib/qr/payload';

export type CloudDesign = {
  id:string;
  name:string;
  qr_type:QRType;
  content_data:{value:string;fields?:Record<string,string|boolean>};
  design_config:{foreground?:string;background?:string};
  created_at:string;
};

function QRPreview({design}:{design:CloudDesign}) {
  const [image,setImage]=useState('');
  useEffect(()=>{
    let active=true;
    async function render(){
      try {
        const QRCode=await import('qrcode');
        const payload=encodePayload({type:design.qr_type,value:design.content_data.value,fields:design.content_data.fields});
        const url=await QRCode.toDataURL(payload,{width:240,margin:3,color:{dark:design.design_config.foreground??'#18233b',light:design.design_config.background??'#ffffff'}});
        if(active)setImage(url);
      } catch { if(active)setImage(''); }
    }
    void render();return()=>{active=false};
  },[design]);
  return image?<Image src={image} alt={`QR code for ${design.name}`} width={160} height={160} unoptimized/>:<div className="profile-qr-empty">Preview unavailable</div>;
}

export function ProfileDesigns({initialDesigns}:{initialDesigns:CloudDesign[]}) {
  const [designs,setDesigns]=useState(initialDesigns);
  const [message,setMessage]=useState('');
  async function remove(id:string) {
    const response=await fetch(`/api/qr-codes/${id}`,{method:'DELETE'}).catch(()=>null);
    if(!response?.ok){setMessage('Unable to delete QR. Try again.');return;}
    setDesigns(current=>current.filter(item=>item.id!==id));setMessage('QR removed from your account.');
  }
  return <><p role="status">{message}</p>{designs.length===0?<div className="panel profile-empty">No QR codes saved to your account yet.</div>:<div className="profile-grid">{designs.map(design=><article className="panel profile-card" key={design.id}><QRPreview design={design}/><div><span className="eyebrow">{design.qr_type}</span><h3 title={design.name}>{design.name}</h3><p>Saved {new Intl.DateTimeFormat('en',{dateStyle:'medium'}).format(new Date(design.created_at))}</p><button type="button" className="profile-delete" onClick={()=>void remove(design.id)}>Delete</button></div></article>)}</div>}</>;
}
