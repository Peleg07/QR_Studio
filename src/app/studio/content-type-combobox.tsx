'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import type { QRType } from '@/lib/qr/payload';

export function ContentTypeCombobox({types,value,onChange,label}:{types:QRType[];value:QRType;onChange:(type:QRType)=>void;label:(type:QRType)=>string}) {
  const [open,setOpen]=useState(false);
  const [active,setActive]=useState(0);
  const root=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);

  useEffect(()=>{
    if(!open)return;
    function outside(event:PointerEvent){if(!root.current?.contains(event.target as Node))setOpen(false);}
    document.addEventListener('pointerdown',outside);
    return()=>document.removeEventListener('pointerdown',outside);
  },[open]);

  function choose(type:QRType){onChange(type);setOpen(false);setActive(types.indexOf(type));trigger.current?.focus();}
  function keyDown(event:KeyboardEvent<HTMLButtonElement>){
    if(event.key==='Escape'){setOpen(false);return;}
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){
      event.preventDefault();
      if(!open){setOpen(true);setActive(types.indexOf(value));}
      else setActive(index=>(index+(event.key==='ArrowDown'?1:-1)+types.length)%types.length);
    }
    if(event.key==='Enter'&&open){event.preventDefault();choose(types[active]);}
  }

  return <div className="content-combobox" ref={root}>
    <button ref={trigger} id="type" type="button" className="content-combobox-trigger" role="combobox" aria-label="Content type" aria-expanded={open} aria-controls="content-type-options" aria-activedescendant={open?`content-type-${types[active]}`:undefined} onClick={()=>{setOpen(current=>!current);setActive(types.indexOf(value));}} onKeyDown={keyDown}>
      <span>{label(value)}</span><ChevronsUpDown size={17} aria-hidden="true"/>
    </button>
    {open&&<div className="content-combobox-popup" id="content-type-options" role="listbox" aria-label="Content types">
      {types.map((type,index)=><button type="button" id={`content-type-${type}`} role="option" aria-selected={value===type} className={index===active?'is-active':''} key={type} onMouseEnter={()=>setActive(index)} onClick={()=>choose(type)}><span>{label(type)}</span>{value===type&&<Check size={16} aria-hidden="true"/>}</button>)}
    </div>}
  </div>;
}
