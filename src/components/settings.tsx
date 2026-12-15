"use client";
import { useState } from "react";
import { Check, LockKeyhole, UserRound, Globe2, Sun, Moon, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/src/lib/appwrite/databases";
import type { StaffProfile } from "@/src/lib/appwrite/types";
import { usePreferences } from "./providers";
import { Spinner, Status } from "./ui";
export function Settings({ profile, onSaved }: { profile: StaffProfile; onSaved: (profile: StaffProfile) => void }) {
  const { t, language, setLanguage, theme, setTheme } = usePreferences();
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone || "");
  const [busy, setBusy] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [showEmailPassword, setShowEmailPassword] = useState(false);
  const [saveError, setSaveError] = useState("");
  const emailChanged = email.trim().toLowerCase() !== profile.email.toLowerCase();
  const [password, setPassword] = useState("");
  const [oldPassword, setOldPassword] = useState("");
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setSaveError("");
    setBusy(true);
    try {
      const result = await api<{ profile: StaffProfile }>("/profile", {
        method: "PATCH",
        body: JSON.stringify({ name: name.trim(), email: email.trim(), phone: phone.trim(), ...(emailChanged ? {currentPassword} : {}) }),
      });
      setName(result.profile.name);
      setEmail(result.profile.email);
      setPhone(result.profile.phone || "");
      setCurrentPassword("");
      onSaved(result.profile);
      toast.success(t("saved"));
    } catch (e) {
      const message = e instanceof Error ? e.message : t("loadError");
      setSaveError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }
  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    if (passwordBusy) return;
    setPasswordBusy(true);
    try {
      const response = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password, oldPassword }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setPassword("");
      setOldPassword("");
      toast.success(t("saved"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("loadError"));
    } finally {
      setPasswordBusy(false);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" />
            တောင်သူ့မိတ်ဆွေ
          </div>
          <h1>
            {t("settings")}
            <span className="heading-dot">.</span>
          </h1>
          <p>{t("settingsSub")}</p>
        </div>
      </div>
      <div className="settings-grid">
        <section className="panel settings-panel">
          <div className="panel-heading">
            <h2>
              <UserRound size={18} />
              {t("personalInformation")}
            </h2>
            <Status value="active" />
          </div>
          <form onSubmit={save} aria-busy={busy}>
            <div className="form-grid">
              <label className="field field-full">
                <span>{t("name")}</span>
                <input
                  id="settings-name"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  disabled={busy}
                  maxLength={128}
                />
              </label>
              <label className="field field-full">
                <span>{t("email")}</span>
                <input
                  id="settings-email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  type="email"
                  required
                  disabled={busy}
                  maxLength={254}
                />
                <small>{t("signInEmailHint")}</small>
              </label>
              {emailChanged && (
                <label className="field field-full">
                  <span>{t("currentPassword")}</span>
                  <div className="password-field">
                    <input
                      id="settings-email-password"
                      type={showEmailPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      required
                      minLength={8}
                      maxLength={256}
                      disabled={busy}
                    />
                    <button type="button" className="icon-button" onClick={() => setShowEmailPassword(!showEmailPassword)} aria-label={showEmailPassword ? t("hidePassword") : t("showPassword")}>
                      {showEmailPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  <small>{t("emailPasswordHint")}</small>
                </label>
              )}
              <label className="field field-full">
                <span>{t("phone")}</span>
                <input
                  id="settings-phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={40}
                  disabled={busy}
                />
              </label>
              <div className="field field-full">
                <span>{t("role")}</span>
                <strong>{t(profile.role)}</strong>
              </div>
            </div>
            {saveError && <p className="field-error" role="alert">{saveError}</p>}
            <button className="button primary" disabled={busy}>
              {busy ? <Spinner /> : <Check size={16} />} {t("save")}
            </button>
          </form>
        </section>
        <div>
          <section className="panel settings-panel">
            <div className="panel-heading">
              <h2>
                <Globe2 size={18} />
                {t("preferences")}
              </h2>
            </div>
            <div className="field">
              <span>{t("language")}</span>
              <div className="segmented-control">
                <button
                  className={language === "my" ? "selected" : ""}
                  onClick={() => setLanguage("my")}
                >
                  မြန်မာ
                </button>
                <button
                  className={language === "en" ? "selected" : ""}
                  onClick={() => setLanguage("en")}
                >
                  English
                </button>
              </div>
            </div>
            <div className="field">
              <span>{t("theme")}</span>
              <div className="segmented-control">
                <button
                  className={theme === "light" ? "selected" : ""}
                  onClick={() => setTheme("light")}
                >
                  <Sun size={16} />
                  {t("light")}
                </button>
                <button
                  className={theme === "dark" ? "selected" : ""}
                  onClick={() => setTheme("dark")}
                >
                  <Moon size={16} />
                  {t("dark")}
                </button>
              </div>
            </div>
          </section>
          <section className="panel settings-panel">
            <div className="panel-heading">
              <h2>
                <LockKeyhole size={18} />
                {t("resetTitle")}
              </h2>
            </div>
            <form onSubmit={changePassword}>
              <label className="field">
                <span>{t("password")}</span>
                <div className="password-field">
                  <input
                    type={showOld ? "text" : "password"}
                    autoComplete="current-password"
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => setShowOld(!showOld)}
                    aria-label={showOld ? t("hidePassword") : t("showPassword")}
                  >
                    {showOld ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>
              <label className="field">
                <span>{t("passwordHint")}</span>
                <div className="password-field">
                  <input
                    type={showNew ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={8}
                    maxLength={256}
                  />
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => setShowNew(!showNew)}
                    aria-label={showNew ? t("hidePassword") : t("showPassword")}
                  >
                    {showNew ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>
              <button className="button secondary" disabled={passwordBusy}>
                {passwordBusy && <Spinner />}
                {t("resetPassword")}
              </button>
            </form>
          </section>
        </div>
      </div>
    </>
  );
}
