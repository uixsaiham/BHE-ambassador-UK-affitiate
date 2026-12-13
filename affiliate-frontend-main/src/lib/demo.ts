// Public, read-only sample account. This token is never sent to the real API.
export const DEMO_TOKEN = "bhe-public-demo-only";
export function demoAvailable() {
  return typeof window !== "undefined" && (window.location.hostname === "affiliate-frontend-main.vercel.app" || window.location.hostname === "localhost");
}
const date = "2026-12-01T10:00:00Z";
const user = {
  id: "demo-student", email: "demo@bheuni.example", full_name: "Alex Morgan",
  role: "student", tier: "bronze", referral_code: "demo-preview",
  wallet_balance: 250, total_earned: 500, created_at: date, updated_at: date,
};
const referrals = [
  {id:"demo-1",lead_name:"Jamie Taylor",lead_email:"jamie@example.com",status:"application_submitted",created_at:date},
  {id:"demo-2",lead_name:"Sam Wilson",lead_email:"sam@example.com",status:"enrolled_home",created_at:date},
  {id:"demo-3",lead_name:"Jordan Lee",lead_email:"jordan@example.com",status:"validated",created_at:date},
];
export function demoResponse(endpoint: string, method: string) {
  if (method !== "GET") throw new Error("Demo preview is read-only. No changes or payout requests are submitted.");
  switch (endpoint) {
    case "/auth/me": return user;
    case "/ambassador/stats": return {...user,total_leads:3,total_enrolments:1,leads_to_next_tier:22,tier_configs:[
      {tier:"bronze",leads_required:10,bonus_amount:25},
      {tier:"silver",leads_required:25,bonus_amount:100},
      {tier:"gold",leads_required:50,bonus_amount:250},
      {tier:"platinum",leads_required:100,bonus_amount:500},
    ]};
    case "/ambassador/referrals": return referrals;
    case "/ambassador/payouts": return [{id:"demo-payout",amount:250,payment_method:"bank_transfer",status:"paid",created_at:date}];
    case "/ambassador/transactions": return [
      {id:"demo-credit",amount:500,description:"Sample enrolment rewards",type:"credit",created_at:date},
      {id:"demo-debit",amount:-250,description:"Sample payout",type:"debit",created_at:date},
    ];
    case "/auth/counsellors": return [];
    default: throw new Error("This feature is unavailable in the read-only demo.");
  }
}
