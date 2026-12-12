"use client";

import React, { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { GoogleLogin } from "@react-oauth/google";
import { api } from "@/lib/api";
import Link from "next/link";
import "./AuthPortal.css";

type Mode = "login" | "register" | "verify" | "forgot" | "reset";

export default function AuthPortal({ initialMode = "login" }: { initialMode?: Mode }) {
  const { login, loginWithGoogle } = useAuth();
  const router = useRouter();

  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    const saved = localStorage.getItem("theme") as "light" | "dark";
    if (saved) setTheme(saved);
  }, []);


  const [mode, setMode] = useState<Mode>(initialMode);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [policyAccepted, setPolicyAccepted] = useState(false);

  // Counsellor the ambassador chooses to route their leads to. "" = None of the above.
  const [counsellors, setCounsellors] = useState<{ id: string; name: string }[]>([]);
  const [counsellorId, setCounsellorId] = useState("");
  useEffect(() => {
    api.get<{ id: string; name: string }[]>("/auth/counsellors")
      .then(setCounsellors)
      .catch(() => setCounsellors([]));
  }, []);

  // Email registration and password reset both use a 6-digit code.
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const [resendSeconds, setResendSeconds] = useState(0);
  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds(resendSeconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // The Google button takes a pixel width (it ignores %), so measure the card
  // and pass a fitting width, otherwise the fixed 376px overflows narrow phones.
  const googleBoxRef = useRef<HTMLDivElement>(null);
  const [googleWidth, setGoogleWidth] = useState(320);
  useEffect(() => {
    const el = googleBoxRef.current;
    if (!el) return;
    const update = () => setGoogleWidth(Math.min(400, Math.max(240, Math.floor(el.offsetWidth))));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  });

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Bounced here after a session ended (expired token or password change).
  useEffect(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("expired")) {
      setNotice("Your session has ended. Please log in again.");
    }
  }, []);

  const resetMessages = () => { setError(null); setSuccess(null); setNotice(null); };
  // login / register live at their own URLs (/login, /signup); forgot & reset are
  // sub-steps of sign-in and stay on the current path.
  const goto = (m: Mode) => {
    resetMessages();
    setOtp(["", "", "", "", "", ""]);
    setVerificationToken(null);
    setMode(m);
    if (m === "login") router.push(`/login${window.location.search}`);
    else if (m === "register") router.push(`/signup${window.location.search}`);
  };

  const hasGoogleClientId = !!process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  // Register: keep the submit button disabled until every mandatory field + the
  // consent box are complete (counsellor is optional). Mirrors the disabled-until-
  // valid behaviour on the refer-a-lead and public capture forms.
  const registerEmailValid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
  const canRegister =
    !!firstName.trim() && !!lastName.trim() && !!phone.trim() &&
    registerEmailValid && password.length >= 8 && policyAccepted;

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      await login(email, password);
    } catch (err: any) {
      setError(err.message || "Invalid email or password.");
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (password.length < 8) { setError("Password must be at least 8 characters."); return; }
    if (!policyAccepted) { setError("Please accept the Programme Terms and Privacy Policy to continue."); return; }
    setLoading(true);
    try {
      await api.post("/auth/register/initiate", {
        email, full_name: `${firstName.trim()} ${lastName.trim()}`,
      });
      setVerificationToken(null);
      setOtp(["", "", "", "", "", ""]);
      setResendSeconds(60);
      setMode("verify");
      setSuccess("Verification code sent from no-reply@bheuni.io. Please check your inbox or spam folder.");
    } catch (err: any) {
      setError(err.message || "Could not send your verification code. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (otp.join("").length !== 6) { setError("Please enter the complete 6-digit code."); return; }
    setLoading(true);
    try {
      let proof = verificationToken;
      if (!proof) {
        const result = await api.post<{ verification_token: string }>("/auth/register/verify", { email, otp: otp.join("") });
        proof = result.verification_token;
        setVerificationToken(proof);
      }
      const chosen = counsellors.find((c) => String(c.id) === counsellorId);
      await api.post("/auth/register/simple", {
        verification_token: proof,
        first_name: firstName,
        last_name: lastName,
        email,
        phone,
        password,
        counsellor_id: chosen ? chosen.id : null,
        counsellor_name: chosen ? chosen.name : null,
        policy_accepted: policyAccepted,
      });
      // Account created, sign straight in (routes to the dashboard).
      await login(email, password);
    } catch (err: any) {
      setError(err.message || "Could not create your account. Please try again.");
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setLoading(true);
    try {
      await api.post("/auth/forgot-password", { email });
      setResendSeconds(60);
      setSuccess(`If ${email} is registered, we've sent a 6-digit reset code. Can't find it? Please check your spam/junk folder.`);
      setOtp(["", "", "", "", "", ""]);
      setPassword("");
      setMode("reset");
    } catch (err: any) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    const otpCode = otp.join("");
    if (otpCode.length < 6) { setError("Please enter the complete 6-digit code."); return; }
    if (password.length < 8) { setError("Password must be at least 8 characters."); return; }
    setLoading(true);
    try {
      await api.post("/auth/reset-password", { email, otp: otpCode, password });
      // Password changed, log in with the new one.
      await login(email, password);
    } catch (err: any) {
      setError(err.message || "Invalid or expired code. Please try again.");
      setLoading(false);
    }
  };

  // ── OTP helpers ───────────────────────────────────────────────────────────
  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const updated = [...otp];
    updated[index] = value.slice(-1);
    setOtp(updated);
    if (value && index < 5) otpRefs.current[index + 1]?.focus();
  };
  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) otpRefs.current[index - 1]?.focus();
  };
  const handleOtpPaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted.length === 6) { setOtp(pasted.split("")); otpRefs.current[5]?.focus(); }
    e.preventDefault();
  };

  // ── Copy per mode ─────────────────────────────────────────────────────────
  const stepConfig: Record<Mode, { title: string; subtitle: string }> = {
    login: {
      title: "Welcome back.",
      subtitle: "Sign in to follow your introductions and see your impact.",
    },
    register: {
      title: "Become an Ambassador",
      subtitle: "Create your ambassador account. It takes under a minute.",
    },
    verify: {
      title: "Verify your email",
      subtitle: `Enter the 6-digit code sent to ${email}. It expires in 10 minutes.`,
    },
    forgot: {
      title: "Reset your password",
      subtitle: "Enter your email and we'll send you a 6-digit reset code.",
    },
    reset: {
      title: "Enter your reset code",
      subtitle: `We sent a 6-digit code to ${email || "your email"}. Enter it and choose a new password. Don't see it? Check your spam/junk folder.`,
    },
  };
  const current = stepConfig[mode];

  const submitHandler =
    mode === "login" ? handleLogin
    : mode === "register" ? handleRegister
    : mode === "verify" ? handleVerifyRegistration
    : mode === "forgot" ? handleForgot
    : handleReset;

  const submitLabel =
    mode === "login" ? "Sign In"
    : mode === "register" ? "Send verification code"
    : mode === "verify" ? "Verify and create account"
    : mode === "forgot" ? "Send reset code"
    : "Reset password";

  // Password strength
  const getStrength = (pwd: string) => {
    if (!pwd) return { level: 0, label: "", color: "" };
    if (pwd.length < 8) return { level: 1, label: "Too short", color: "bg-red-500" };
    if (pwd.length < 12) return { level: 2, label: "Moderate", color: "bg-yellow-500" };
    if (pwd.length < 16) return { level: 3, label: "Strong", color: "bg-blue-500" };
    return { level: 4, label: "Very strong", color: "bg-emerald-500" };
  };
  const strength = getStrength(password);

  const inputCls = "w-full bg-slate-950/60 border border-slate-800 text-white rounded-xl py-3 pl-10 pr-4 text-sm outline-none transition-all placeholder:text-slate-600 focus:border-orange-500/50 focus:ring-2 focus:ring-orange-500/10";
  const labelCls = "block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider";

  return (
    <div className={`${theme} auth-shell`}>
      <div className="auth-window">
      <aside className="auth-story">

        <div className="auth-story-copy">
          <span className="auth-story-mark" aria-hidden="true">↗</span>
          <h1>A little introduction.<br/><span>A brighter future.</span></h1>
          <p>Help a friend take their next step. Build something to be proud of.</p>
          <div className="auth-story-points"><span><i className="fa-solid fa-check"/> Free to join</span><span><i className="fa-solid fa-check"/> Make an impact</span></div>
        </div>
        <div className="auth-story-photo" role="img" aria-label="Three university friends walking together on campus">
          <div className="auth-photo-note"><span><i className="fa-solid fa-graduation-cap"/></span><div><strong>Their next chapter.</strong><p>It could start with you.</p></div></div>
        </div>
        <div className="auth-story-footer">YOUR INTRODUCTION. THEIR FUTURE.</div>
      </aside>
      <section className="auth-main" aria-labelledby="auth-heading">
        <Link href="/" className="auth-home-button"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m10 5-7 7 7 7M3 12h18"/></svg><span>Back to home</span></Link>
        
        <div className="auth-form-wrap">
          <Link href="/" className="auth-form-logo" aria-label="BHE Uni home">
          <img src="/logo.png" alt="BHE Uni" width="132" height="53" />
        </Link>
          <div className="auth-form-heading"><h2 id="auth-heading">{current.title}</h2><p>{current.subtitle}</p></div>
          <div className="auth-form-card">
          {/* Sign In / Sign Up switch . always-visible way to reach either flow
              (each also has its own URL). Hidden during forgot/reset. */}
          {(mode === "login" || mode === "register") && (
            <div className="auth-mode-switch grid grid-cols-2 gap-1 p-1 mb-6 bg-slate-950/60 border border-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => goto("login")}
                aria-pressed={mode === "login"}
                className={`py-2.5 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                  mode === "login"
                    ? "bg-gradient-to-r from-orange-500 to-orange-600 text-white shadow-md shadow-orange-600/25"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <i className="fa-solid fa-right-to-bracket text-xs mr-1.5"></i>Sign In
              </button>
              <button
                type="button"
                onClick={() => goto("register")}
                aria-pressed={mode === "register"}
                className={`relative py-2.5 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                  mode === "register"
                    ? "bg-gradient-to-r from-orange-500 to-orange-600 text-white shadow-md shadow-orange-600/25"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <i className="fa-solid fa-user-plus text-xs mr-1.5"></i>Sign Up
              </button>
            </div>
          )}

          {/* Google . sign in AND sign up (creates the account if new) */}
          {(mode === "login" || mode === "register") && (
            <div className="mb-5">
              <div ref={googleBoxRef} className="auth-google flex justify-center w-full">
                {hasGoogleClientId ? (
                  <GoogleLogin
                    onSuccess={async (credentialResponse) => {
                      if (credentialResponse.credential) {
                        resetMessages();
                        setLoading(true);
                        try {
                          await loginWithGoogle(credentialResponse.credential);
                        } catch (err: any) {
                          setError(err.message || "Google authentication failed.");
                          setLoading(false);
                        }
                      }
                    }}
                    onError={() => setError("Google authentication failed.")}
                    theme={theme === "dark" ? "filled_black" : "outline"}
                    shape="pill"
                    size="large"
                    width={String(googleWidth)}
                    text={mode === "register" ? "signup_with" : "continue_with"}
                    logo_alignment="center"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => loginWithGoogle("mock_google.tester@bheuni.dev_Google Tester").catch(() => setError("Test sign-in failed."))}
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-3 bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-700 font-semibold rounded-full py-3 text-sm transition-colors border border-slate-300 shadow-sm"
                  >
                              <img src="https://www.google.com/favicon.ico" alt="" className="h-4 w-4" />
                    Continue with Google
                  </button>
                )}
              </div>
              <div className="my-5 flex items-center gap-3">
                <hr className="flex-1 border-slate-700/50" />
                <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest">or with email</span>
                <hr className="flex-1 border-slate-700/50" />
              </div>
            </div>
          )}

          <form onSubmit={submitHandler} className="auth-fields">
            {notice && !error && (
              <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl text-xs flex items-center gap-2.5">
                <i className="fa-solid fa-circle-info text-sm shrink-0"></i>
                <span className="leading-tight">{notice}</span>
              </div>
            )}
            {error && (
              <div className="p-3.5 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-xs flex items-center gap-2.5">
                <i className="fa-solid fa-circle-exclamation text-sm shrink-0"></i>
                <span className="leading-tight">{error}</span>
              </div>
            )}
            {success && (
              <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl text-xs flex items-center gap-2.5">
                <i className="fa-solid fa-circle-check text-sm shrink-0"></i>
                <span className="leading-tight">{success}</span>
              </div>
            )}

            {/* ── REGISTER: First + Last ── */}
            {mode === "register" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="auth-first-name" className={labelCls}>First name <span className="text-red-500">*</span></label>
                    <div className="relative">
                      <i className="fa-regular fa-user absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"></i>
                      <input id="auth-first-name" name="givenName" autoComplete="given-name" type="text" required placeholder="Alex" className={inputCls} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="auth-last-name" className={labelCls}>Last name <span className="text-red-500">*</span></label>
                    <div className="relative">
                      <i className="fa-regular fa-user absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"></i>
                      <input id="auth-last-name" name="familyName" autoComplete="family-name" type="text" required placeholder="Mercer" className={inputCls} value={lastName} onChange={(e) => setLastName(e.target.value)} />
                    </div>
                  </div>
                </div>
                <div>
                  <label htmlFor="auth-phone" className={labelCls}>Phone number <span className="text-red-500">*</span></label>
                  <div className="relative">
                    <i className="fa-solid fa-phone absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"></i>
                    <input id="auth-phone" name="phone" autoComplete="tel" type="tel" required placeholder="07700 900123" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                </div>
                {counsellors.length > 0 && (
                  <div>
                    <label className={labelCls}>Your BHE Uni counsellor</label>
                    <div className="relative">
                      <i className="fa-solid fa-user-tie absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"></i>
                      <select className={inputCls} value={counsellorId} onChange={(e) => setCounsellorId(e.target.value)}>
                        <option value="">None of the above</option>
                        {counsellors.map((c) => (
                          <option key={c.id} value={String(c.id)}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ── Email (login / register / forgot) ── */}
            {(mode === "login" || mode === "register" || mode === "forgot") && (
              <div>
                <label htmlFor="auth-email" className={labelCls}>Email address <span className="text-red-500">*</span></label>
                <div className="relative">
                  <i className="fa-regular fa-envelope absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"></i>
                  <input id="auth-email" name="email" autoComplete="email" type="email" required placeholder="alex.m@university.com" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
              </div>
            )}

            {/* ── Reset: 6-digit code ── */}
            {(mode === "reset" || mode === "verify") && (
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-4 uppercase tracking-wider text-center">{mode === "verify" ? "Verification code" : "Reset code"}</label>
                <div className="flex gap-2 justify-center" onPaste={handleOtpPaste}>
                  {otp.map((digit, i) => (
                    <input
                      key={i}
                      ref={(el) => { otpRefs.current[i] = el; }}
                      type="text" inputMode="numeric" maxLength={1} value={digit}
                      aria-label={`Code digit ${i + 1}`} autoComplete={i === 0 ? "one-time-code" : "off"}
                      onChange={(e) => handleOtpChange(i, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(i, e)}
                      className="w-12 h-14 text-center text-xl font-bold bg-slate-950/60 border border-slate-800 text-white rounded-xl outline-none transition-all focus:border-orange-500/60 focus:ring-2 focus:ring-orange-500/15 focus:scale-105 caret-transparent"
                    />
                  ))}
                </div>
                <p className="text-center text-xs text-slate-500 mt-4">
                  Didn&apos;t get it?{" "}
                  <button type="button" disabled={loading || resendSeconds > 0} onClick={(event) => mode === "verify" ? handleRegister(event) : handleForgot(event)} className="text-orange-400 hover:text-orange-300 hover:underline font-medium disabled:opacity-50 disabled:cursor-not-allowed">{resendSeconds > 0 ? `Resend in ${resendSeconds}s` : "Resend code"}</button>
                </p>
                {mode === "verify" && (
                  <button type="button" disabled={loading} onClick={() => goto("register")} className="block mx-auto mt-3 text-xs text-orange-400 hover:underline">Change email or registration details</button>
                )}
              </div>
            )}

            {/* ── Password (login / register / reset) ── */}
            {(mode === "login" || mode === "register" || mode === "reset") && (
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    {mode === "login" ? "Password" : mode === "reset" ? "New password" : "Create password"} <span className="text-red-500">*</span>
                  </label>
                  {mode === "login" ? (
                    <button type="button" onClick={() => goto("forgot")} className="text-xs text-orange-400 hover:text-orange-300 transition-colors">Forgot?</button>
                  ) : (
                    <span className="text-xs text-slate-600">8+ characters</span>
                  )}
                </div>
                <div className="relative">
                  <i className="fa-solid fa-lock absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"></i>
                  <input
                    id="auth-password" name="password" autoComplete={mode === "login" ? "current-password" : "new-password"} type={showPassword ? "text" : "password"} required placeholder="••••••••" minLength={mode === "login" ? undefined : 8}
                    className="w-full bg-slate-950/60 border border-slate-800 text-white rounded-xl py-3 pl-10 pr-10 text-sm outline-none transition-all placeholder:text-slate-600 focus:border-orange-500/50 focus:ring-2 focus:ring-orange-500/10"
                    value={password} onChange={(e) => setPassword(e.target.value)}
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-300 transition-colors">
                    <i className={showPassword ? "fa-solid fa-eye-slash" : "fa-solid fa-eye"}></i>
                  </button>
                </div>
                {(mode === "register" || mode === "reset") && password.length > 0 && (
                  <>
                    <div className="mt-2.5 flex gap-1">
                      {[1, 2, 3, 4].map((lvl) => (
                        <div key={lvl} className={`h-1 flex-1 rounded-full transition-all duration-300 ${password.length > 0 && lvl <= strength.level ? strength.color : "bg-slate-800"}`} />
                      ))}
                    </div>
                    {strength.label && <p className="text-xs text-slate-500 mt-1">{strength.label}</p>}
                  </>
                )}
              </div>
            )}

            {/* Policy acceptance (register only) */}
            {mode === "register" && (
              <label className="auth-consent flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={policyAccepted}
                  onChange={(e) => setPolicyAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 flex-shrink-0 accent-orange-500"
                />
                <span className="text-xs text-slate-400 leading-relaxed">
                  <span className="text-red-500 font-bold">*</span>{" "}
                  I agree to the{" "}
                  <a href="/rewards-terms-and-conditions" target="_blank" className="text-orange-400 font-semibold hover:underline">Programme Terms</a>{" "}
                  and{" "}
                  <a href="/privacy-policy" target="_blank" className="text-orange-400 font-semibold hover:underline">Privacy Policy</a>.
                </span>
              </label>
            )}

            {/* Marketing SMS notice (register only) - informational, soft opt-in; no
                checkbox. Tells ambassadors they may receive programme SMS and how to
                opt out, at the point we collect their number. */}
            {mode === "register" && (
              <p className="auth-sms-note flex items-start gap-1.5 text-[11px] text-slate-500 leading-relaxed">
                <i className="fa-solid fa-comment-dots mt-0.5 flex-shrink-0"></i>
                <span>We may occasionally text you about the ambassador programme. Reply STOP anytime to opt out.</span>
              </p>
            )}

            {/* Submit */}
            <button
              type="submit" disabled={loading || (mode === "register" && !canRegister)}
              className="w-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 text-white font-semibold rounded-xl py-3.5 mt-2 transition-all shadow-lg shadow-orange-600/20 hover:shadow-orange-500/30 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none flex items-center justify-center gap-2 text-sm"
            >
              {loading ? (
                <><i className="fa-solid fa-spinner animate-spin"></i><span>Processing...</span></>
              ) : (
                <><span>{submitLabel}</span><i className="fa-solid fa-arrow-right text-xs"></i></>
              )}
            </button>

            {/* Footer toggle */}
            <p className="text-center text-sm text-slate-400 mt-6 pt-2 leading-relaxed">
              {mode === "login" ? (
                <>Don&apos;t have an ambassador account?{" "}
                  <button type="button" onClick={() => goto("register")} className="text-orange-400 hover:text-orange-300 font-bold hover:underline transition-all">Sign up free</button>
                </>
              ) : mode === "register" ? (
                <>Already have an account?{" "}
                  <button type="button" onClick={() => goto("login")} className="text-orange-400 hover:text-orange-300 font-bold hover:underline transition-all">Sign in</button>
                </>
              ) : (
                <button type="button" onClick={() => goto("login")} className="text-orange-400 hover:text-orange-300 font-medium hover:underline transition-all">
                  <i className="fa-solid fa-arrow-left text-[10px] mr-1"></i>Back to Sign In
                </button>
              )}
            </p>
          </form>

          <p className="text-center text-[11px] text-slate-500 mt-5">
            <a href="/rewards-terms-and-conditions" target="_blank" className="hover:text-orange-400 font-semibold">Programme Terms</a>
            <span className="mx-2">·</span>
            <a href="/privacy-policy" target="_blank" className="hover:text-orange-400 font-semibold">Privacy Policy</a>
          </p>
          </div>
        </div>
      </section>
      </div>
    </div>
  );
}
