"use client";
import {useEffect,useRef,useState} from "react";
import ReferralForm from "./ReferralForm";
import {Icon} from "./PortalUI";
export default function ReferralModal({onClose,onSuccess}:{onClose:()=>void;onSuccess:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);const [busy,setBusy]=useState(false);
 useEffect(()=>{
  const element=dialog.current;const previous=document.activeElement as HTMLElement|null;const overflow=document.body.style.overflow;
  element?.showModal();element?.querySelector<HTMLInputElement>("input")?.focus();document.body.style.overflow="hidden";
  return()=>{element?.close();document.body.style.overflow=overflow;previous?.focus();};
 },[]);
 return <dialog ref={dialog} className="portal-referral-modal" aria-labelledby="referral-modal-title" onCancel={e=>{e.preventDefault();if(!busy)onClose();}} onClick={e=>{if(e.target===e.currentTarget&&!busy){const box=e.currentTarget.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)onClose();}}}>
  <div className="portal-modal-heading"><div><h2 id="referral-modal-title">Add a referral</h2><p>A new introduction. A new opportunity.</p></div><button type="button" className="portal-modal-close" onClick={onClose} disabled={busy} aria-label="Close referral form"><Icon name="close" size={18}/></button></div>
  <ReferralForm onSuccess={onSuccess} onBusyChange={setBusy}/>
 </dialog>;
}
