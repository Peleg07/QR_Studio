'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronsUpDown, Search } from 'lucide-react';
import type { QRType } from '@/lib/qr/payload';

export function ContentTypeCombobox({types,value,onChange,label}:{types:QRType[];value:QRType;onChange:(type:QRType)=>void;label:(type:QRType)=>string}) {
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState('');
  const [active,setActive]=useState(0);
  const root=useRef<HTMLDivElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const returningFocus=useRef(false);
  const matches=types.filter(type=>label(type).toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(()=>{
    if(!open)return;
    function outside(event:PointerEvent){if(!root.current?.contains(event.target as Node)){setOpen(false);setQuery('');}}
    document.addEventListener('pointerdown',outside);
    return()=>document.removeEventListener('pointerdown',outside);
  },[open]);

  function choose(type:QRType){onChange(type);setOpen(false);setQuery('');setActive(0);returningFocus.current=true;input.current?.focus();returningFocus.current=false;}
  function keyDown(event:KeyboardEvent<HTMLInputElement>){
    if(event.key==='Escape'){setOpen(false);setQuery('');return;}
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){
      event.preventDefault();setOpen(true);
      if(matches.length)setActive(index=>(index+(event.key==='ArrowDown'?1:-1)+matches.length)%matches.length);
    }
    if(event.key==='Enter'&&open&&matches[active]){event.preventDefault();choose(matches[active]);}
  }

  return <div className="content-combobox" ref={root}>
    <div className="content-combobox-control">
      <Search size={18} aria-hidden="true"/>
      <input ref={input} id="type" role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls="content-type-options" aria-activedescendant={open&&matches[active]?`content-type-${matches[active]}`:undefined} value={open?query:label(value)} placeholder="Search content types…" onFocus={()=>{if(!returningFocus.current){setOpen(true);setActive(Math.max(0,types.indexOf(value)));}}} onChange={event=>{setQuery(event.target.value);setActive(0);setOpen(true);}} onKeyDown={keyDown}/>
      <button type="button" aria-label="Toggle content types" tabIndex={-1} onMouseDown={event=>event.preventDefault()} onClick={()=>{setOpen(!open);setQuery('');if(!open)input.current?.focus();}}><ChevronsUpDown size={16} aria-hidden="true"/></button>
    </div>
    {open&&<div className="content-combobox-popup" id="content-type-options" role="listbox" aria-label="Content types">
      {matches.length===0?<p className="content-combobox-empty">No content types found.</p>:matches.map((type,index)=><button type="button" id={`content-type-${type}`} role="option" aria-selected={value===type} className={index===active?'is-active':''} key={type} onMouseEnter={()=>setActive(index)} onClick={()=>choose(type)}><span>{label(type)}</span>{value===type&&<Check size={16} aria-hidden="true"/>}</button>)}
    </div>}
  </div>;
}
