"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import PolicyConsentGate from "@/components/PolicyConsentGate";
import { Icon } from "@/components/portal/PortalUI";
import { DEMO_TOKEN } from "@/lib/demo";
import { getAuthToken } from "@/lib/api";
import "../ambassador.css";
import "./portal.css";
const navigation = [
  ["Overview", "/dashboard", "overview"],
  ["My referrals", "/dashboard/referrals", "users"],
  ["Wallet & payouts", "/dashboard/wallet", "wallet"],
  ["Achievements", "/dashboard/achievements", "spark"],
  ["My profile", "/dashboard/settings", "profile"],
];
export default function DashboardLayout({children}:{children:React.ReactNode}) {
  const {user,loading,logout}=useAuth();
  const router=useRouter(); const path=usePathname(); const [open,setOpen]=useState(false);const [dark,setDark]=useState(false);
  useEffect(()=>{const saved=localStorage.getItem("bhe-portal-theme");setDark(saved?saved==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches);},[]);
  function toggleTheme(){setDark(current=>{const next=!current;localStorage.setItem("bhe-portal-theme",next?"dark":"light");return next;});}
  useEffect(()=>{if(!loading&&!user)router.replace(`/login?next=${encodeURIComponent(path)}`);},[loading,user,router,path]);
  useEffect(()=>{setOpen(false);},[path]);
  useEffect(()=>{if(!open)return;const overflow=document.body.style.overflow;document.body.style.overflow="hidden"; const close=(e:KeyboardEvent)=>{if(e.key==="Escape")setOpen(false);};window.addEventListener("keydown",close);return()=>{document.body.style.overflow=overflow;window.removeEventListener("keydown",close);};},[open]);
  if(loading||!user)return <div className="amb-site amb-loading"><span className="portal-loading-dot"/>Opening your ambassador space…</div>;
  const initials=user.full_name.split(" ").map(n=>n[0]).slice(0,2).join("");
  const title=navigation.find(([,url])=>url===path)?.[0]||"Your space";
  return <div className={`amb-site portal-shell${dark?" portal-dark":""}`}>
    {open&&<button className="portal-scrim" aria-label="Close navigation" onClick={()=>setOpen(false)}/>}
    <aside className={`portal-sidebar ${open?"is-open":""}`}>
      <Link href="/" className="portal-logo" aria-label="BHE Uni home"><img src={dark?"/logo-white.png":"/logo.png"} alt="BHE Uni" width="128" height="52"/></Link>
      <span className="portal-sidebar-caption">WORKSPACE</span>
      <nav aria-label="Ambassador navigation" id="portal-navigation">{navigation.map(([label,url,icon])=><Link key={url} href={url} aria-current={path===url?"page":undefined}><Icon name={icon} size={19}/><span>{label}</span>{path===url&&<i className="portal-nav-dot"/>}</Link>)}</nav>
      <div className="portal-sidebar-bottom"><div className="portal-help"><Icon name="help" size={22}/><strong>Need a hand?</strong><p>Ask us about referrals or rewards.</p><a href="mailto:ask@bheuni.io">Contact support <Icon name="arrow" size={15}/></a></div><button className="portal-logout" onClick={logout}><Icon name="logout" size={17}/> Sign out</button></div>
    </aside>
    <div className="portal-workspace"><header className="portal-topbar"><div className="portal-topbar-title"><button className="portal-mobile-menu" aria-label={open?"Close navigation":"Open navigation"} aria-expanded={open} aria-controls="portal-navigation" onClick={()=>setOpen(!open)}><Icon name={open?"close":"menu"}/></button><span className="portal-topbar-location"><strong>{title}</strong><span className="portal-topbar-subtitle">BHE Uni Ambassador</span></span></div><div className="portal-account"><button type="button" className="portal-theme-toggle" onClick={toggleTheme} aria-label={dark?"Switch to light mode":"Switch to dark mode"} aria-pressed={dark} title={dark?"Switch to light mode":"Switch to dark mode"}><Icon name={dark?"sun":"moon"} size={17}/></button><span className="portal-account-name">{user.full_name}<small>Ambassador</small></span><Link href="/dashboard/settings" className="portal-avatar" aria-label="Open your profile">{initials}</Link></div></header>
      <main className="portal-main">{getAuthToken()===DEMO_TOKEN&&<div className="portal-notice" role="status">Demo portal · Sample data only. Changes and payouts are disabled.</div>}{user.suspended&&<div role="alert" className="portal-notice">Your account is suspended. Introductions and sharing are unavailable. <a href="mailto:ask@bheuni.io">Contact our team</a>.</div>}{user.policy?.needs_acceptance?<PolicyConsentGate/>:children}</main>
      <footer className="portal-footer"><span>© {new Date().getFullYear()} BHE Uni · Boost Education Service Ltd.</span><div><Link href="/rewards-terms-and-conditions">Programme terms</Link><Link href="/privacy-policy">Privacy policy</Link></div></footer>
    </div>
  </div>;
}
