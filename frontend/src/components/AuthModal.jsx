import React, { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Sparkles, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  validateEmail,
  validateFullName,
  validatePassword,
} from "../utils/validators";

export default function AuthModal({ isOpen, initialMode = "login", onClose, onSuccess }) {
  const { signIn, signUp, isSupabaseConfigured } = useAuth();
  const [mode, setMode] = useState(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrors({});
      setServerError("");
      setSuccessMsg("");
      setShowPassword(false);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const isSignUp = mode === "signup";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError("");
    setSuccessMsg("");

    const nextErrors = {};
    if (isSignUp) {
      const nameErr = validateFullName(fullName);
      if (nameErr) nextErrors.fullName = nameErr;
    }
    const emailErr = validateEmail(email);
    if (emailErr) nextErrors.email = emailErr;

    const passErr = validatePassword(password, { isSignUp });
    if (passErr) nextErrors.password = passErr;

    if (isSignUp && password !== confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      if (isSignUp) {
        const res = await signUp({ fullName, email, password });
        if (res?.session) {
          onSuccess?.("Account created! Welcome to NovaChat AI.");
          onClose();
        } else {
          setSuccessMsg(
            "Account created! Check your email inbox to confirm your address before signing in."
          );
          setMode("login");
        }
      } else {
        await signIn({ email, password });
        onSuccess?.("Welcome back!");
        onClose();
      }
    } catch (err) {
      setServerError(err.message || "Authentication failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (target) => {
    setMode(target);
    setErrors({});
    setServerError("");
    setSuccessMsg("");
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md rounded-3xl border border-[#3C4043] bg-[#1E1F20] p-6 shadow-2xl animate-slide-up sm:p-7">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-[#9AA0A6] transition hover:bg-[#333537] hover:text-white"
          aria-label="Close modal"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="gemini-spark-bg mb-3 flex h-11 w-11 items-center justify-center rounded-2xl shadow-lg">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <h2 className="text-xl font-semibold text-white">
            {isSignUp ? "Create your account" : "Sign in to NovaChat AI"}
          </h2>
          <p className="mt-1 text-sm text-[#9AA0A6]">
            {isSignUp
              ? "Unlock chat history, uploads, file generation, and 20 requests / 3 hrs."
              : "Access your chats, file uploads, and AI tools."}
          </p>
        </div>

        {/* Supabase Setup Notice */}
        {!isSupabaseConfigured && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Supabase credentials are not configured yet. Add{" "}
              <code className="rounded bg-black/30 px-1">VITE_SUPABASE_URL</code> and{" "}
              <code className="rounded bg-black/30 px-1">VITE_SUPABASE_ANON_KEY</code>{" "}
              to <code className="rounded bg-black/30 px-1">frontend/.env</code>.
            </span>
          </div>
        )}

        {/* Tabs */}
        <div className="mb-5 grid grid-cols-2 rounded-full bg-[#131314] p-1">
          <button
            type="button"
            onClick={() => switchMode("login")}
            className={`rounded-full py-2 text-sm font-medium transition ${
              !isSignUp
                ? "bg-[#282A2C] text-white shadow"
                : "text-[#9AA0A6] hover:text-white"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode("signup")}
            className={`rounded-full py-2 text-sm font-medium transition ${
              isSignUp
                ? "bg-[#282A2C] text-white shadow"
                : "text-[#9AA0A6] hover:text-white"
            }`}
          >
            Sign Up
          </button>
        </div>

        {serverError && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {isSignUp && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#C4C7C5]">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Alex Morgan"
                autoComplete="name"
                className={`w-full rounded-xl border bg-[#131314] px-3.5 py-2.5 text-sm text-white placeholder-[#5F6368] outline-none transition focus:border-[#8AB4F8] ${
                  errors.fullName ? "border-red-500/70" : "border-[#3C4043]"
                }`}
              />
              {errors.fullName && (
                <p className="mt-1 text-xs text-red-300">{errors.fullName}</p>
              )}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#C4C7C5]">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              className={`w-full rounded-xl border bg-[#131314] px-3.5 py-2.5 text-sm text-white placeholder-[#5F6368] outline-none transition focus:border-[#8AB4F8] ${
                errors.email ? "border-red-500/70" : "border-[#3C4043]"
              }`}
            />
            {errors.email && (
              <p className="mt-1 text-xs text-red-300">{errors.email}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#C4C7C5]">
              Password
            </label>
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isSignUp ? "Minimum 8 characters" : "Enter your password"}
              autoComplete={isSignUp ? "new-password" : "current-password"}
              className={`w-full rounded-xl border bg-[#131314] px-3.5 py-2.5 text-sm text-white placeholder-[#5F6368] outline-none transition focus:border-[#8AB4F8] ${
                errors.password ? "border-red-500/70" : "border-[#3C4043]"
              }`}
            />
            {errors.password && (
              <p className="mt-1 text-xs text-red-300">{errors.password}</p>
            )}

            {/* Show Password explicitly placed BELOW the password field */}
            <label className="mt-2 inline-flex cursor-pointer select-none items-center gap-2 text-xs text-[#9AA0A6] hover:text-[#E3E3E3]">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(e) => setShowPassword(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[#5F6368] bg-[#131314] accent-[#8AB4F8]"
              />
              <span>Show Password</span>
            </label>
          </div>

          {isSignUp && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#C4C7C5]">
                Confirm Password
              </label>
              <input
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                className={`w-full rounded-xl border bg-[#131314] px-3.5 py-2.5 text-sm text-white placeholder-[#5F6368] outline-none transition focus:border-[#8AB4F8] ${
                  errors.confirmPassword ? "border-red-500/70" : "border-[#3C4043]"
                }`}
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-xs text-red-300">
                  {errors.confirmPassword}
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#8AB4F8] px-4 py-2.5 text-sm font-semibold text-[#131314] transition hover:bg-[#AECBFA] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isSignUp ? "Create Account" : "Sign In"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
