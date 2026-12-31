"use client";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams, useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Sprout,
  ShieldCheck,
  Globe2,
  Eye,
  EyeOff,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { usePreferences } from "./providers";
import { AppDownload } from "./app-download";
import { Spinner } from "./ui";
export function Login({ reset = false }: { reset?: boolean }) {
  const { t, language, setLanguage } = usePreferences();
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const action = reset ? "reset" : recovery ? "recovery" : "login";
      const body = reset
        ? {
            userId: params.get("userId"),
            secret: params.get("secret"),
            password,
          }
        : recovery
          ? { email }
          : { email, password };
      const response = await fetch(`/api/auth/${action}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (reset) {
        toast.success(t("saved"));
        router.replace("/login");
      } else if (recovery) {
        setSent(true);
      } else {
        router.replace(result.redirect);
        router.refresh();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t("appError"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-page">
      <section className="login-story">
        <Link className="brand brand-light" href="/login">
          <Image src="/logo.png" alt={t("appName")} width={58} height={58} className="brand-logo" priority />
          <span className="brand-name">{t("appName")}</span>
        </Link>
        <div className="login-story-content">
          <span className="login-story-label">
            <span /> AGRICULTURE, CONNECTED.
          </span>
          <h1>
            {t("loginBrandTitle")
              .split("\n")
              .map((line, index) => (
                <span key={line}>
                  {line}
                  {index === 0 ? <br /> : null}
                </span>
              ))}
          </h1>
          <p>{t("loginBrandSub")}</p>
          <div className="login-story-rule" />
          <div className="login-story-footer">
            <Sprout size={18} />
            <span>{t("healthyFields")}</span>
          </div>
        </div>
        <span className="photo-credit">Photography · Unsplash</span>
      </section>
      <section className="login-form-panel">
        <div className="login-top">
          <Link className="brand login-mobile-brand" href="/login">
            <Image src="/logo.png" alt={t("appName")} width={48} height={48} className="brand-logo" priority />
            <span className="brand-name">{t("appName")}</span>
          </Link>
          <button
            className="language-button"
            onClick={() => setLanguage(language === "my" ? "en" : "my")}
          >
            <Globe2 size={17} />
            {language === "my" ? "မြန်မာ" : "English"}
          </button>
        </div>
        <div className="login-form-inner">
          <span className="login-emblem">
            <Image src="/logo.png" alt={t("appName")} width={88} height={88} className="brand-logo" priority />
          </span>
          <div className="eyebrow app-name">{t("appName")}</div>
          <h2>{t(reset || recovery ? "resetTitle" : "loginTitle")}</h2>
          <p className="login-description">
            {t(reset ? "passwordHint" : "loginSub")}
          </p>
          {sent ? (
            <div className="recovery-success">
              <CheckCircle2 size={32} />
              <p>{t("recoverySent")}</p>
              <button
                className="button secondary"
                onClick={() => {
                  setRecovery(false);
                  setSent(false);
                }}
              >
                {t("backToLogin")}
              </button>
            </div>
          ) : (
            <form onSubmit={submit}>
              {!reset ? (
                <label className="field">
                  <span>{t("email")}</span>
                  <input
                    name="email"
                    type="email"
                    autoComplete="username"
                    required
                    maxLength={254}
                    value={email}
                    placeholder="name@example.com"
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
              ) : null}
              {!recovery ? (
                <label className="field">
                  <span>{t("password")}</span>
                  <div className="password-field">
                    <input
                      name="password"
                      type={show ? "text" : "password"}
                      autoComplete={reset ? "new-password" : "current-password"}
                      required
                      minLength={reset ? 12 : 8}
                      maxLength={256}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      className="icon-button"
                      type="button"
                      onClick={() => setShow(!show)}
                      aria-label={t("password")}
                    >
                      {show ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </label>
              ) : null}
              {!reset && !recovery ? (
                <div className="forgot-row">
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      setRecovery(true);
                      setError("");
                    }}
                  >
                    {t("forgotPassword")}
                  </button>
                </div>
              ) : null}
              {error ? (
                <div className="form-error" role="alert">
                  {error}
                </div>
              ) : null}
              <button className="button primary login-submit" disabled={busy}>
                {busy ? <Spinner /> : null}
                {t(
                  busy
                    ? "signingIn"
                    : reset
                      ? "resetPassword"
                      : recovery
                        ? "sendReset"
                        : "signIn",
                )}
                <ArrowRight size={18} />
              </button>
            </form>
          )}
          {recovery && !sent ? (
            <button
              className="text-link back-login"
              onClick={() => {
                setRecovery(false);
                setError("");
              }}
            >
              <ArrowLeft size={15} />
              {t("backToLogin")}
            </button>
          ) : null}
          {reset ? (
            <Link href="/login" className="text-link back-login">
              <ArrowLeft size={15} />
              {t("backToLogin")}
            </Link>
          ) : null}
          {!reset && !recovery && <AppDownload className="button secondary login-download" />}
          <div className="login-security">
            <ShieldCheck size={18} />
            <span>{t("staffOnly")}</span>
          </div>
        </div>
        <footer className="login-footer">
          <span>© {new Date().getFullYear()} {t("appName")}</span>
          <span>
            <span className="live-dot" /> Appwrite
          </span>
        </footer>
      </section>
    </main>
  );
}
