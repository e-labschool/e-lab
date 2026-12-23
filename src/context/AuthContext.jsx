import { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { supabase, isSupabaseConfigured } from "../lib/supabaseClient.js";
import { sameJson, mergeSameUserSession } from "../lib/authSessionMerge.js";
import { confirmationRedirectUrl } from "../lib/signupFlow.js";

export const AuthContext = createContext(null);

// Single source of truth for "who is signed in and what is their profile"
// across the whole app. When Supabase isn't configured (see
// lib/supabaseClient.js) this provider still works — session is always
// null, isConfigured is false, and every action rejects with a clear error
// instead of the app crashing or silently pretending to succeed.
//
// Profile rows are keyed by `id` = auth.users.id (the standard Supabase
// convention for a table with an automatic profile-creation trigger,
// matching the schema you set up in Supabase) — not a separate `user_id`
// column.
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loadingSession, setLoadingSession] = useState(isSupabaseConfigured);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [authError, setAuthError] = useState(null);

  const profileRef = useRef(null);
  const userIdRef = useRef(null);
  const profileRequest = useRef(0);
  const identityEpoch = useRef(0);
  const mounted = useRef(false);

  // Returns the fetched row (or null) directly, in addition to updating
  // context state — callers that need the value immediately (e.g. the
  // sign-in redirect, which must read `role` right away) can await this
  // instead of racing a subsequent render of `profile`.
  //
  // SILENT REVALIDATION (tab-switch bug): when a profile for this same
  // user is already loaded, a refetch must NOT flip `loadingProfile` on
  // (ProtectedRoute used to answer that with a full-page loader, which
  // unmounted the entire signed-in tree -- Learn page, open simulation,
  // admin editor -- and reset scroll to the top) and must not replace the
  // profile object unless a field really changed. Errors are swallowed in
  // silent mode so a flaky network on tab return can't blank the UI.
  const fetchProfile = useCallback(async (userId, { silent } = {}) => {
    if (!supabase || !userId || userIdRef.current !== userId) return null;
    const request = ++profileRequest.current;
    const epoch = identityEpoch.current;
    const isSilent = profileRef.current?.id === userId && silent !== false;
    if (!isSilent) setLoadingProfile(true);
    const sameIdentity = () => mounted.current && userIdRef.current === userId && identityEpoch.current === epoch;
    const isCurrent = () => sameIdentity() && profileRequest.current === request;
    try {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
      if (!sameIdentity()) return null;
      // A newer request may own state, but a caller awaiting sign-in can
      // still use its own matching result for the immediate redirect.
      if (error || data?.id !== userId) {
        if (isCurrent() && !isSilent) setAuthError(error?.message || "Profile not found.");
        return isSilent ? profileRef.current : null;
      }
      if (isCurrent()) {
        const next = sameJson(profileRef.current, data) ? profileRef.current : data;
        profileRef.current = next;
        setProfile(next);
        setAuthError(null);
      }
      return data;
    } catch (error) {
      if (isCurrent() && !isSilent) setAuthError(error?.message || "Couldn't load your profile.");
      return sameIdentity() && isSilent ? profileRef.current : null;
    } finally {
      if (isCurrent()) setLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    mounted.current = true;
    let live = true, eventSeen = false, timer;
    const applySession = (nextSession, event) => {
      if (!live) return;
      const nextId = nextSession?.user?.id ?? null;
      const sameUser = nextId !== null && nextId === userIdRef.current;
      setLoadingSession(false);
      if (sameUser) {
        setSession((prev) => mergeSameUserSession(prev, nextSession));
        if (event === "USER_UPDATED") {
          clearTimeout(timer);
          timer = setTimeout(() => { if (live) fetchProfile(nextId, { silent: true }); }, 0);
        }
        return;
      }
      clearTimeout(timer);
      userIdRef.current = nextId;
      ++identityEpoch.current;
      ++profileRequest.current;
      profileRef.current = null;
      setProfile(null);
      setAuthError(null);
      setLoadingProfile(Boolean(nextId));
      setSession(nextSession ?? null);
      // Do not call the DB SDK within Supabase's auth callback/lock.
      if (nextId) timer = setTimeout(() => { if (live) fetchProfile(nextId); }, 0);
    };

    const { data: subscription } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!live) return;
      eventSeen = true;
      applySession(nextSession, event);
    });
    supabase.auth.getSession().then(({ data, error }) => {
      if (!live || eventSeen) return;
      applySession(data?.session ?? null, "INITIAL_SESSION");
      if (error) setAuthError(error.message);
    }).catch((error) => {
      if (!live || eventSeen) return;
      setLoadingSession(false);
      setAuthError(error?.message || "Couldn't load your session.");
    });
    return () => {
      live = false;
      mounted.current = false;
      ++identityEpoch.current;
      ++profileRequest.current;
      clearTimeout(timer);
      userIdRef.current = null;
      profileRef.current = null;
      subscription.subscription.unsubscribe();
    };
  }, [fetchProfile]);

  // `metadata` (full_name, role, school, country, grade_or_class,
  // curriculum, level) is passed as Supabase auth user metadata
  // (`options.data`), NOT written to the profiles table directly by the
  // client — your database trigger reads it from the new auth.users row
  // (`raw_user_meta_data`) and creates the profiles row automatically.
  // The client never inserts into profiles itself on sign-up.
  async function signUp({ email, password, metadata }) {
    if (!supabase) throw new Error("Sign-up is unavailable: e-Lab is not yet connected to Supabase.");
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      // emailRedirectTo: where the confirmation link returns to. Only honoured
      // if it is in the Supabase "Redirect URLs" allow-list; otherwise Supabase
      // silently uses the Site URL (the pre-existing behaviour).
      options: { data: metadata, emailRedirectTo: confirmationRedirectUrl(window.location.origin) },
    });
    if (error) throw error;
    return data;
  }

  // Re-sends the sign-up confirmation email (used by the "check your email"
  // screen). Same redirect target as signUp.
  async function resendConfirmation(email) {
    if (!supabase) throw new Error("Resending is unavailable: e-Lab is not yet connected to Supabase.");
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: confirmationRedirectUrl(window.location.origin) },
    });
    if (error) throw error;
  }

  async function signIn({ email, password }) {
    if (!supabase) throw new Error("Sign-in is unavailable: e-Lab is not yet connected to Supabase.");
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error; // Auth event clears only the signed-out identity.
  }

  async function sendPasswordReset(email) {
    if (!supabase) throw new Error("Password reset is unavailable: e-Lab is not yet connected to Supabase.");
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  }

  // Saves non-sensitive PREFERENCE metadata (e.g. the chosen curricula) on the signed-in user. Supabase merges top-level
  // keys. user_metadata is editable by the user, so never use it for roles, plans or entitlements.
  async function updateUserMetadata(data) {
    if (!supabase) throw new Error("Saving is unavailable: e-Lab is not yet connected to Supabase.");
    const { data: res, error } = await supabase.auth.updateUser({ data });
    if (error) throw error;
    if (res?.user) setSession((prev) => (prev?.user?.id === res.user.id ? { ...prev, user: res.user } : prev));
    return res?.user ?? null;
  }

  async function updatePassword(newPassword) {
    if (!supabase) throw new Error("Password update is unavailable: e-Lab is not yet connected to Supabase.");
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  }

  // Used by the Profile pages to save EDITS (name/school/country/level/
  // grade) after the row already exists — initial creation is the
  // database trigger's job, not this function's.
  // Self-service profile edits only — explicitly whitelisted to the six
  // fields a normal signed-in user is allowed to change themselves.
  // role/status/email/id/created_at can never reach the database through
  // this function, regardless of what a caller passes in, matching the
  // profiles column-level grant lockdown (which would reject them at the
  // database anyway — this is the same boundary enforced one layer
  // earlier, not a substitute for it).
  //
  // Also switched from .upsert() to a plain .update(): after that same
  // lockdown, upsert's insert-on-conflict path isn't the right shape for
  // an editing operation on a row that (per the signup trigger) always
  // already exists — this function only ever edits, it never creates.
  const SELF_EDITABLE_FIELDS = ["full_name", "school", "country", "grade_or_class", "curriculum", "level"];

  async function upsertProfile(fields) {
    if (!supabase || !session?.user?.id) {
      throw new Error("You need to be signed in to save a profile.");
    }
    const epoch = identityEpoch.current;
    const safeFields = Object.fromEntries(
      Object.entries(fields).filter(([key]) => SELF_EDITABLE_FIELDS.includes(key))
    );
    const { data, error } = await supabase
      .from("profiles")
      .update(safeFields)
      .eq("id", session.user.id)
      .select()
      .single();
    if (error) throw error;
    if (userIdRef.current === data?.id && mounted.current && identityEpoch.current === epoch) {
      ++profileRequest.current;
      profileRef.current = data;
      setProfile(data);
      setLoadingProfile(false);
      setAuthError(null);
    }
    return data;
  }

  const value = {
    isConfigured: isSupabaseConfigured,
    session,
    user: session?.user ?? null,
    profile: profile?.id === session?.user?.id ? profile : null,
    loadingSession,
    loadingProfile,
    authError,
    signUp,
    resendConfirmation,
    signIn,
    signOut,
    sendPasswordReset,
    updatePassword,
    updateUserMetadata,
    upsertProfile,
    fetchProfile,
    refetchProfile: () => fetchProfile(session?.user?.id),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth({optional=false}={}) {
  const ctx = useContext(AuthContext);
  if (!ctx && !optional) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
