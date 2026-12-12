import type { CSSProperties } from "react";

const icons: Record<string, string> = {
  sun: "fa-sun", moon: "fa-moon", overview: "fa-table-cells-large", phone: "fa-table-cells-large",
  users: "fa-user-group", cap: "fa-graduation-cap", spark: "fa-award",
  wallet: "fa-wallet", profile: "fa-user", logout: "fa-arrow-right-from-bracket",
  shield: "fa-shield-halved", arrow: "fa-arrow-right", link: "fa-link",
  copy: "fa-copy", check: "fa-check", menu: "fa-bars-staggered", close: "fa-xmark",
  search: "fa-magnifying-glass", plus: "fa-plus", clock: "fa-clock",
  bank: "fa-building-columns", gift: "fa-gift", chevron: "fa-chevron-down",
  help: "fa-circle-question", mail: "fa-envelope", lock: "fa-lock",
  trophy: "fa-trophy", whatsapp: "fa-whatsapp", bolt: "fa-bolt",
};
export function Icon({name="spark",size=20}:{name?:string;size?:number}) {
  return <i aria-hidden="true" className={`portal-fa ${name==="whatsapp"?"fa-brands":"fa-solid"} ${icons[name]||icons.spark}`} style={{"--icon-size":`${size}px`} as CSSProperties}/>;
}
export function Medal({level="Bronze"}:{level?:string}) {
  return <div className={`portal-level-emblem ${level.toLowerCase()}`} aria-label={`${level} level`}><Icon name={level.toLowerCase()==="platinum"?"trophy":"spark"} size={34}/></div>;
}
export const statusLabel=(status:string)=>({submitted:"In review",validated:"Qualified",application_submitted:"Applied",offer_made:"Offer received",enrolled_home:"Enrolled",enrolled_international:"Enrolled",rejected:"Closed"}[status]||status.replaceAll("_"," "));
export const statusTone=(status:string)=>status.startsWith("enrolled")?"green":status==="rejected"?"red":["validated","offer_made"].includes(status)?"orange":"blue";
export const journeyStep=(status:string)=>status.startsWith("enrolled")?3:["validated","application_submitted","offer_made"].includes(status)?2:1;
