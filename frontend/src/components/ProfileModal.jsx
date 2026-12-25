import React, { useEffect, useState } from "react";
import { Crown, Loader2, LogOut, Save, User, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getInitials } from "../utils/formatters";
import UsageIndicator from "./UsageIndicator";

export default function ProfileModal({
  isOpen,
  usage,
  secondsLeft,
  onClose,
  onSuccess,
  onError,
}) {
  const { profile, signOut, updateUserProfile } = useAuth();
  const [fullName, setFullName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen && profile) {
      setFullName(profile.full_name || "");
    }
  }, [isOpen, profile]);

  if (!isOpen || !profile) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    if (!fullName.trim()) {
      onError?.("Display name cannot be empty.");
      return;
    }
    setSaving(true);
    try {
      await updateUserProfile({
        fullName: fullName.trim(),
        avatarUrl: profile.avatar_url || null,
      });
      onSuccess?.("Profile updated.");
      onClose();
    } catch (err) {
      onError?.(err.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      onSuccess?.("Signed out.");
      onClose();
    } catch (err) {
      onError?.(err.message || "Failed to sign out.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-sm rounded-3xl border border-[#3C4043] bg-[#1E1F20] p-6 shadow-2xl animate-slide-up">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-[#9AA0A6] transition hover:bg-[#333537] hover:text-white"
          aria-label="Close profile"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-5 flex flex-col items-center text-center">
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={profile.full_name}
              className="mb-3 h-16 w-16 rounded-full border border-[#3C4043] object-cover"
            />
          ) : (
            <div className="gemini-spark-bg mb-3 flex h-16 w-16 items-center justify-center rounded-full text-xl font-bold text-white">
              {getInitials(profile.full_name)}
            </div>
          )}
          <h3 className="text-lg font-semibold text-white">{profile.full_name}</h3>
          <p className="text-xs text-[#9AA0A6]">{profile.email}</p>
          <span
            className={`mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              profile.tier === "pro"
                ? "bg-amber-500/20 text-amber-300"
                : "bg-[#4285F4]/15 text-[#8AB4F8]"
            }`}
          >
            {profile.tier === "pro" ? (
              <Crown className="h-3 w-3" />
            ) : (
              <User className="h-3 w-3" />
            )}
            {profile.tier === "pro" ? "Pro Plan" : "Free Plan"}
          </span>
        </div>

        <div className="mb-5">
          <UsageIndicator usage={usage} secondsLeft={secondsLeft} />
        </div>

        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#C4C7C5]">
              Display Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-[#3C4043] bg-[#131314] px-3.5 py-2 text-sm text-white outline-none focus:border-[#8AB4F8]"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#8AB4F8] px-4 py-2 text-sm font-semibold text-[#131314] transition hover:bg-[#AECBFA] disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>Save Changes</span>
          </button>
        </form>

        <button
          type="button"
          onClick={handleSignOut}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-[#3C4043] bg-[#282A2C] px-4 py-2 text-sm font-medium text-red-300 transition hover:bg-red-500/15"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}
