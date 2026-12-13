"use client";
import Link from "next/link";
import Image from "next/image";
import ProgrammeBenefits from "@/components/ProgrammeBenefits";
import { useEffect } from "react";
import { AmbassadorNav, AmbassadorFooter, Icon, LevelCards, Medal, StoreLinks, DashboardPreview, ShareCard } from "@/components/AmbassadorDesign";
import "./ambassador.css";
const Join = ()=> <Link className="amb-button primary" href="/signup">Become an Ambassador <Icon name="arrow" size={19}/></Link>;
export default function Home(){
 useEffect(() => {
   const root = document.querySelector<HTMLElement>(".amb-site");
   if (!root || !window.IntersectionObserver) return;
   const groups: [string, string][] = [
     [".amb-value-strip .amb-container > div", "rise"],
     [".amb-section-heading", "rise"],
     [".amb-benefits > article", "alternate"],
     [".amb-steps > article", "rise"],
     [".amb-levels > article", "scale"],
     [".amb-journey", "left"],
     [".amb-app-grid > div:first-child", "left"],
     [".amb-app-visual", "right"],
     [".amb-bento > article", "alternate"],
     [".amb-trust-grid > article", "rise"],
     [".amb-trust-contact", "fade"],
     [".amb-final", "scale"],
     [".amb-impact-top", "fade"],
     [".amb-impact-copy", "rise"],
     [".amb-impact-footer > span", "rise"],
     [".amb-footer-grid > div", "rise"],
     [".amb-footer-bottom", "fade"],
   ];
   const observer = new IntersectionObserver(entries => {
     entries.forEach(entry => {
       if (!entry.isIntersecting) return;
       entry.target.classList.add("amb-motion-visible");
       observer.unobserve(entry.target);
     });
   }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });
   const elements: HTMLElement[] = [];
   groups.forEach(([selector, effect]) => {
     root.querySelectorAll<HTMLElement>(selector).forEach((element, index) => {
       element.dataset.motion = effect === "alternate" ? (index % 2 ? "right" : "left") : effect;
       element.style.setProperty("--amb-motion-delay", `${(index % 4) * 85}ms`);
       element.classList.add("amb-motion-ready");
       elements.push(element);
       observer.observe(element);
     });
   });
   const revealFocused = (event: FocusEvent) => {
     if (!(event.target instanceof Element)) return;
     const element = event.target.closest<HTMLElement>(".amb-motion-ready");
     if (element) {
       element.classList.add("amb-motion-visible");
       observer.unobserve(element);
     }
   };
   root.addEventListener("focusin", revealFocused);
   return () => {
     observer.disconnect();
     root.removeEventListener("focusin", revealFocused);
     elements.forEach(element => {
       element.classList.remove("amb-motion-ready", "amb-motion-visible");
       delete element.dataset.motion;
       element.style.removeProperty("--amb-motion-delay");
     });
   };
 }, []);
 return <div className="amb-site"><AmbassadorNav/><main><section className="amb-editorial-hero" aria-labelledby="hero-heading"><div className="amb-container"><div className="amb-editorial-heading"><span className="amb-hero-left-dots" aria-hidden="true"><i/><i/><i/><i/><i/></span><div><h1 id="hero-heading"><span>Help Someone</span><br/><span>Take Their <em>Next Step.</em></span></h1></div><div className="amb-editorial-intro"><p>Introduce friends to free, impartial UK study guidance and earn £500 for each eligible enrolment, paid in two instalments.</p><a className="amb-editorial-text-link" href="#how-it-works">See how it works <Icon name="arrow" size={17}/></a></div></div><div className="amb-editorial-stage"><div className="amb-editorial-mission"><p>Help a friend find<br/>their way forward.</p><div className="amb-editorial-consent"><Icon name="shield" size={19}/><span>Only with their permission.<br/>Always on their terms.</span></div></div><figure className="amb-editorial-photo amb-editorial-photo-first"><Image src="/images/hero-graduates.jpg" alt="Two graduates celebrating their next chapter together" fill sizes="(max-width: 760px) 48vw, 30vw" preload/><figcaption><span>THEIR NEXT CHAPTER</span><strong>A future worth sharing.</strong></figcaption><Link href="/signup" className="amb-editorial-round-cta" aria-label="Become an Ambassador">Start<br/>something<br/>good <Icon name="arrow" size={22}/></Link></figure><figure className="amb-editorial-photo amb-editorial-photo-second"><Image src="/images/hero-students.jpg" alt="Friends learning and sharing ideas together in a library" fill sizes="(max-width: 760px) 48vw, 30vw" preload/><figcaption><span>YOUR POSITIVE IMPACT</span><strong>It starts with a friend.</strong></figcaption></figure><div className="amb-editorial-action"><div className="amb-editorial-action-top"><Icon name="cap" size={38}/><span>FREE GUIDANCE.<br/>REAL POSSIBILITIES.</span></div><h2>Open a door.<br/>Make a difference.</h2><p>Free advisor support for your friend. Recognition for the difference you make.</p><Join/></div></div><div className="amb-editorial-bottom"><span><Icon name="check" size={16}/>Free to join</span><span><Icon name="shield" size={16}/>GDPR compliant</span><span><Icon name="users" size={16}/>Consent first</span><a href="#how-it-works">A better next step, together <span>↓</span></a></div></div></section>
 <div className="amb-value-strip"><div className="amb-container">{[["cap","Free advisor support for your friend"],["spark","Rewards for eligible enrolments"],["shield","Your data protected under UK GDPR"]].map(([icon,text])=><div key={text}><Icon name={icon}/><span>{text}</span></div>)}</div></div>
 <ProgrammeBenefits/>
 <section id="how-it-works" className="amb-section amb-how amb-reveal"><div className="amb-container"><div className="amb-section-heading"><h2>Three simple steps</h2></div><div className="amb-steps">{[["01","Introduce","Share your link or add a friend's details with their consent.","users"],["02","We guide them","A BHE Uni advisor gives free, impartial advice on courses and applications.","cap"],["03","Get rewarded","Track your enrolment reward in the portal, with each instalment released after verification and approval.","wallet"]].map(([n,title,copy,icon])=><article key={n}><div className="amb-step-top"><span>{n}</span><Icon name={icon} size={30}/></div><h3>{title}</h3><p>{copy}</p></article>)}</div><p className="amb-consent-note"><Icon name="shield" size={18}/>Your friend is never pressured. They decide what is right for them.</p></div></section>
 <section id="levels" className="amb-section amb-container amb-reveal"><div className="amb-section-heading"><h2>Grow as an ambassador</h2><p>Unlock recognition as you help more people explore higher education.</p></div><LevelCards/><div className="amb-journey"><div><span>Your journey to Platinum</span><span>Every introduction is a step forward <Icon name="arrow" size={16}/></span></div><div className="amb-journey-track">{["Bronze","Silver","Gold","Platinum"].map(l=><span key={l}><i/>{l}</span>)}</div></div><div hidden data-thank-you-slot="unapproved"/></section>
 <section id="app" className="amb-app-section"><div className="amb-container amb-app-grid"><div className="amb-reveal"><h2>Your introductions.<br/>Your impact.<br/><em>Now in your pocket.</em></h2><p>Add a friend in seconds, track every step of their journey and unlock achievements on the go.</p><div className="amb-feature-chips"><span><Icon name="check" size={16}/>Track every introduction</span><span><Icon name="check" size={16}/>Follow every milestone</span></div><StoreLinks/></div><div className="amb-app-visual amb-reveal"><div className="amb-app-rings"/><div className="amb-phone amb-phone-screenshot" role="img" aria-label="BHE Uni Ambassador app Home screen in an iPhone 16 Pro mockup"><div className="amb-phone-screen"><Image src="/app/ambassador-app-screen.jpg" alt="BHE Uni Ambassador app showing tier, referral sharing and referral progress" width={590} height={1280} sizes="(max-width: 760px) 268px, 288px" className="amb-app-screenshot"/><div className="amb-island" aria-hidden="true"/><div className="amb-screenshot-home-indicator" aria-hidden="true"/></div></div><div className="amb-float app-float-one"><Icon name="cap"/><div><b>Advisor assigned</b><small>A new chapter begins</small></div></div><div className="amb-float app-float-two"><Medal level="Silver"/><div><b>Silver level unlocked</b><small>Your impact, recognised</small></div></div></div></div></section>
 <section className="amb-section amb-container amb-reveal"><div className="amb-section-heading"><h2>Everything in one place</h2><p>A clear view of the difference you&apos;re making.</p></div><div className="amb-bento"><article className="amb-card amb-bento-dashboard"><h3>Your student portal. Everything in view.</h3><DashboardPreview/></article><article className="amb-card amb-bento-share"><ShareCard/></article><article className="amb-card"><div className="amb-tile-label"><Icon name="users"/><span>THEIR JOURNEY</span></div><h3>Every step, together.</h3><div className="amb-pipeline">{["Introduced","Advised","Applied"].map((s,i)=><div key={s}><span>{i+1}</span><b>{s}</b>{i<2&&<Icon name="arrow" size={16}/>}</div>)}</div></article><article className="amb-card"><div className="amb-tile-label"><Icon name="spark"/><span>AMBASSADOR LEVELS</span></div><h3>Good things grow.</h3><div className="amb-mini-medals">{["Bronze","Silver","Gold","Platinum"].map(l=><div key={l}><Medal level={l}/><small>{l}</small></div>)}</div></article><article className="amb-card"><div className="amb-tile-label"><Icon name="bell"/><span>KEEP IN THE LOOP</span></div><h3>The moments that matter.</h3><div className="amb-notice-list"><p><Icon name="users" size={19}/>New introduction <span>Consent confirmed</span></p><p><Icon name="cap" size={19}/>Advisor assigned <span>Free session booked</span></p><p><Icon name="spark" size={19}/>Certificate unlocked <span>Your impact, recognised</span></p></div></article></div></section>
 <section id="trust" className="amb-section amb-trust amb-reveal"><div className="amb-container"><div className="amb-section-heading"><h2>Built on trust</h2></div><div className="amb-trust-grid">{[["users","Consent first","We only contact people who have agreed to be introduced."],["cap","Impartial advice","Advisors recommend what is right for the student, not for us."],["shield","Your data, protected","Handled under UK GDPR."]].map(([icon,title,copy])=><article key={title}><span className="amb-icon-box"><Icon name={icon}/></span><h3>{title}</h3><p>{copy} {icon==="shield"&&<Link href="/privacy-policy">Read our privacy policy.</Link>}</p></article>)}</div></div></section>
 <section className="amb-impact-section" aria-labelledby="impact-heading"><Image className="amb-impact-photo" src="/images/impact-friends.jpg" quality={90} alt="A group of friends smiling together outdoors" fill sizes="100vw"/><div className="amb-impact-shade"/><div className="amb-container amb-impact-inner"><div className="amb-impact-top"><span className="amb-impact-label"><Icon name="spark" size={16}/> YOUR INTRODUCTION. THEIR FUTURE.</span><span className="amb-impact-wordmark">BHE UNI <span>AMBASSADORS</span></span></div><div className="amb-impact-copy"><span className="amb-impact-kicker">A FRIEND. A CONVERSATION. A NEW BEGINNING.</span><h2 id="impact-heading">Their next chapter.<br/><span>It could start with you.</span></h2><div className="amb-impact-action"><p>Connect a friend with free, impartial UK study guidance.<br/>Help them take the next step. We’ll recognise your impact.</p><Join/></div></div><div className="amb-impact-footer"><span><Icon name="users" size={20}/>Free guidance for your friend</span><span><Icon name="spark" size={20}/>Rewards for your impact</span><span><Icon name="shield" size={20}/>Consent at every step</span></div></div></section></main><AmbassadorFooter/></div>
}
