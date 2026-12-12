"use client";
export default function DashboardBannerCarousel({onShare}:{onShare:()=>void}){return <section className="amb-dashboard-banner"><h2>Every introduction opens a door</h2><p>Share your link and connect friends with free, expert advice.</p><button onClick={onShare} className="amb-button primary">Share my link</button></section>}
