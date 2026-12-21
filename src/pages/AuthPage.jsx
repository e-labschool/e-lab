import { useEffect, useRef, useState } from "react";
import { useSearchParams, useNavigate, useLocation, Link } from "react-router-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useSettings } from "../context/SettingsContext.jsx";
import Container from "../components/ui/Container.jsx";
import Wordmark from "../components/layout/Wordmark.jsx";
import CopyrightNotice from "../components/layout/CopyrightNotice.jsx";
import Button from "../components/ui/Button.jsx";
import CountrySelect from "../components/ui/CountrySelect.jsx";
import SignupConfirmation from "../components/auth/SignupConfirmation.jsx";
import CurriculumField from "../components/auth/CurriculumField.jsx";
import TeacherProfileFields from "../components/auth/TeacherProfileFields.jsx";
import { buildTeacherProfileMetadata, validateTeacherProfile } from "../data/teacherProfile.js";
import { DEFAULT_CURRICULUM_ID, buildCurriculumMetadata, curriculaForRole } from "../data/curricula.js";
import { classifySignUp, savePending, loadPending, clearPending } from "../lib/signupFlow.js";

const inputClasses =
  "w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2.5 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:border-[var(--color-indigo)] focus:outline-none focus:ring-2 focus:ring-[var(--color-indigo)]/30";
const labelClasses = "mb-1.5 block text-xs font-medium text-[var(--color-ink-soft)]";

function PasswordInput({ id, value, onChange, autoComplete, placeholder, inputRef }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        ref={inputRef}
        type={visible ? "text" : "password"}
        required
        minLength={8}
        autoComplete={autoComplete}
        placeholder={placeholder}
        className={`${inputClasses} pr-9`}
        value={value}
        onChange={onChange}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-ink-faint)] hover:text-[var(--color-ink)]"
      >
        {visible ? <EyeOff size={15} /> : <Eye size={15} />}
      </button>
    </div>
  );
}

// One authentication page for both roles — the role only changes which
// extra profile fields are collected on sign-up and where a successful
// sign-in lands; the underlying Supabase auth calls are identical (see
// AuthContext), never two parallel auth systems.
export default function AuthPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const role = searchParams.get("role") === "teacher" ? "teacher" : "student";
  const requestedNext = searchParams.get("next");
  // Return only to a local application path, not a protocol-relative/external URL.
  const next = requestedNext && /^\/(?![\/\\])/.test(requestedNext) && !/[\\\x00-\x1f]/.test(requestedNext) ? requestedNext : null;
  const [tab, setTab] = useState(searchParams.get("tab") === "create-account" ? "create-account" : "sign-in");
  const { user, loadingSession, fetchProfile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Set after a sign-up that needs email confirmation; survives a refresh of
  // this tab (sessionStorage) so the user is not dropped back on a blank form.
  const [pending, setPending] = useState(() => loadPending());
  const [prefillEmail, setPrefillEmail] = useState("");

  // Landing here from the confirmation link (?confirmed=1). Supabase's
  // detectSessionInUrl may already have signed the user in from the link's
  // token; if so, carry on to their dashboard exactly like a normal sign-in.
  const confirmed = searchParams.get("confirmed") === "1";
  const linkProblem = /error_code=(otp_expired|access_denied)|error=access_denied/.test(location.hash)
    ? "That confirmation link has expired or was already used. Try logging in - if your email is confirmed it will work."
    : null;
  useEffect(() => {
    if (!confirmed || loadingSession || !user) return;
    let cancelled = false;
    fetchProfile(user.id).then((p) => {
      if (!cancelled) navigate(`/${p?.role || role}`, { replace: true });
    });
    return () => { cancelled = true; };
  }, [confirmed, loadingSession, user, fetchProfile, navigate, role]);

  function handleSignedUpPending(email) {
    const p = { email, sentAt: Date.now() };
    savePending(p);
    setPending(p);
  }
  function leaveConfirmation(nextTab, email = "") {
    clearPending();
    setPending(null);
    setPrefillEmail(email);
    setTab(nextTab);
    // Drop ?confirmed=1 etc. is unnecessary here; keep role/next as they are.
  }

  function switchRole(nextRole) {
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);
      params.set("role", nextRole);
      return params;
    });
  }

  if (pending) {
    return (
      <>
        <Container className="flex min-h-[calc(100vh-4rem)] items-center justify-center py-12">
          <div className="w-full max-w-md rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-6 shadow-sm sm:p-8">
            <div className="mb-5 flex justify-center"><Wordmark /></div>
            <SignupConfirmation
              email={pending.email}
              sentAt={pending.sentAt}
              onBackToLogin={() => leaveConfirmation("sign-in", pending.email)}
              onWrongEmail={() => leaveConfirmation("create-account")}
            />
          </div>
        </Container>
        <CopyrightNotice />
      </>
    );
  }

  return (
    <>
      <Container className="flex min-h-[calc(100vh-4rem)] items-center justify-center py-12">
      <div className="w-full max-w-md rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-8 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <Wordmark />
          <h1 className="mt-5 font-display text-2xl font-semibold tracking-tight text-[var(--color-ink)]">
            Welcome to e-Lab
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-soft)]">Sign in to continue your learning journey.</p>

          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-indigo-soft)] px-3 py-1 text-xs font-medium text-[var(--color-indigo)]">
            {role === "teacher" ? "Teacher Account" : "Student Account"}
          </span>
          <button
            type="button"
            onClick={() => switchRole(role === "teacher" ? "student" : "teacher")}
            className="mt-1.5 text-xs text-[var(--color-ink-faint)] underline-offset-2 hover:text-[var(--color-ink)] hover:underline"
          >
            {role === "teacher" ? "Signing up as a student instead?" : "Signing up as a teacher instead?"}
          </button>
        </div>

        <div className="mt-6 grid grid-cols-2 rounded-md border border-[var(--color-line)] p-1 text-sm">
          <button
            type="button"
            onClick={() => setTab("sign-in")}
            className={`rounded py-1.5 font-medium transition-colors ${tab === "sign-in" ? "bg-[var(--color-ink)] text-[var(--color-paper)]" : "text-[var(--color-ink-soft)]"}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setTab("create-account")}
            className={`rounded py-1.5 font-medium transition-colors ${tab === "create-account" ? "bg-[var(--color-ink)] text-[var(--color-paper)]" : "text-[var(--color-ink-soft)]"}`}
          >
            Create Account
          </button>
        </div>

        <div className="mt-6">
          {tab === "sign-in" ? (
            <SignInForm
              role={role}
              next={next}
              initialEmail={prefillEmail}
              notice={confirmed ? (user ? "Email confirmed. Taking you to your dashboard..." : "Email confirmed - you can log in now.") : null}
              linkProblem={linkProblem}
              onSwitchTab={() => setTab("create-account")}
            />
          ) : (
            <CreateAccountForm role={role} onSignedUpPending={handleSignedUpPending} />
          )}
        </div>
      </div>
      </Container>
      <CopyrightNotice />
    </>
  );
}

function SignInForm({ role, next, onSwitchTab, initialEmail = "", notice = null, linkProblem = null }) {
  const { signIn, fetchProfile } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const passwordRef = useRef(null);
  // Arriving from "Back to login" with the email already filled in: the next
  // thing to type is the password.
  useEffect(() => { if (initialEmail) passwordRef.current?.focus(); }, [initialEmail]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { user } = await signIn({ email, password });
      // Load the authenticated user's row from public.profiles and read
      // its role to decide where to land — not just the role this page
      // happened to be opened for, which may be wrong (e.g. a teacher
      // opening /auth?role=student by mistake still lands in /teacher).
      const profile = await fetchProfile(user.id);
      const destination = next || `/${profile?.role || role}`;
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message || "Something went wrong signing in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {notice && <p role="status" data-testid="signin-notice" className="rounded-md bg-[var(--color-teal-soft)] px-3 py-2 text-xs font-medium text-[var(--color-teal)]">{notice}</p>}
      {linkProblem && <p role="alert" className="text-xs text-[var(--color-coral)]">{linkProblem}</p>}
      <div>
        <label className={labelClasses} htmlFor="signin-email">Email <span className="text-[var(--color-coral)]">*</span></label>
        <input id="signin-email" type="email" required autoComplete="email" className={inputClasses} value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div>
        <label className={labelClasses} htmlFor="signin-password">Password <span className="text-[var(--color-coral)]">*</span></label>
        <PasswordInput id="signin-password" inputRef={passwordRef} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
      </div>
      {error && <p role="alert" className="text-xs text-[var(--color-coral)]">{error}</p>}
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign In"}
      </Button>
      <div className="flex items-center justify-between text-xs">
        <Link to="/forgot-password" className="text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]">Forgot password?</Link>
        <button type="button" onClick={onSwitchTab} className="text-[var(--color-ink-faint)] hover:text-[var(--color-ink)]">
          Don't have an account? <span className="font-medium text-[var(--color-indigo)]">Create Account</span>
        </button>
      </div>
    </form>
  );
}

function CreateAccountForm({ role, onSignedUpPending }) {
  const { signUp, fetchProfile, isConfigured } = useAuth();
  const { settings } = useSettings();
  const registrationOpen = role === "teacher" ? settings.allow_teacher_registration : settings.allow_student_registration;
  const navigate = useNavigate();
  const [fields, setFields] = useState({
    fullName: "", email: "", password: "", confirmPassword: "",
    school: "", country: "", classGrade: "",
  });
  // Curriculum is required; IB Diploma is preselected so nobody is blocked. Students pick one, teachers one or more
  // (curriculaForRole enforces that even if the role is switched on this page after choosing).
  const [curricula, setCurricula] = useState([DEFAULT_CURRICULUM_ID]);
  const [curriculumOther, setCurriculumOther] = useState("");
  // Teacher-only extra fields (required school name + professional field). Students never see or send them.
  const [professionalField, setProfessionalField] = useState("");
  const [professionalOther, setProfessionalOther] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  // Switching role on this page must not leave teacher-only errors behind.
  useEffect(() => { setFieldErrors({}); }, [role]);

  function set(key, value) {
    setFields((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    // Teacher-only: school name + professional field are required (inline messages, focus on the first problem).
    const teacherErrors = role === "teacher" ? validateTeacherProfile({ school: fields.school, professionalField }) : {};
    setFieldErrors(teacherErrors);
    const firstBad = teacherErrors.school ? "su-school" : teacherErrors.professionalField ? "su-prof-field" : null;
    if (firstBad) {
      document.getElementById(firstBad)?.focus();
      return;
    }

    if (fields.password.length < 8) return setError("Password must be at least 8 characters.");
    if (fields.password !== fields.confirmPassword) return setError("Passwords don't match.");
    if (curriculaForRole(role, curricula).length === 0) return setError("Choose a curriculum.");

    setLoading(true);
    try {
      // Sent as Supabase auth user metadata (options.data) — your database
      // trigger reads this from the new auth.users row and creates the
      // matching profiles row automatically. The client never writes to
      // profiles directly on sign-up.
      const metadata = {
        full_name: fields.fullName,
        role,
        school: fields.school,
        country: fields.country,
        // Teacher only: school (trimmed; same key the trigger copies into profiles.school) + professional_field(+_other),
        // which live in user_metadata only. Display data, never used for access. See docs/TEACHER_SIGNUP_FIELDS.md.
        ...(role === "teacher" ? buildTeacherProfileMetadata({ school: fields.school, professionalField, other: professionalOther }) : {}),
        // curriculum (text, copied into profiles.curriculum by the existing trigger), curricula (ids) and, with "Other",
        // curriculum_other. No database migration: see docs/CURRICULA_AND_LOCKS.md.
        ...buildCurriculumMetadata(role, curricula, curriculumOther),
        grade_or_class: fields.classGrade,
      };

      const data = await signUp({ email: fields.email.trim(), password: fields.password, metadata });
      const { user } = data;

      if (classifySignUp(data) === "signed-in") {
        // Email confirmation is off for this project — a session exists
        // immediately, and the trigger has already created the profile
        // row as part of the same signUp transaction.
        await fetchProfile(user.id);
        navigate(`/${role}`, { replace: true });
        return;
      }

      // No session: either email confirmation is required (new user) or the
      // address is already registered (Supabase returns an obfuscated user
      // with empty `identities` instead of an error). Both deliberately show
      // the SAME "Check your email" screen, so it never reveals whether an
      // address has an account. The trigger still fires for new users
      // (attached to auth.users), so the profile row exists by the time they
      // confirm and log in.
      onSignedUpPending(fields.email.trim());
    } catch (err) {
      setError(err.message || "Something went wrong creating your account.");
    } finally {
      setLoading(false);
    }
  }

  if (!isConfigured) {
    return <p className="text-sm text-[var(--color-ink-soft)]">Account creation isn't available yet — e-Lab isn't connected to an authentication service.</p>;
  }

  if (!registrationOpen) {
    return (
      <p className="text-sm text-[var(--color-ink-soft)]">
        {role === "teacher" ? "Teacher" : "Student"} registration is currently unavailable. Please check back later, or sign in if you already have an account.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <label className={labelClasses} htmlFor="su-name">Full Name <span className="text-[var(--color-coral)]">*</span></label>
        <input id="su-name" required className={inputClasses} value={fields.fullName} onChange={(e) => set("fullName", e.target.value)} />
      </div>
      <div>
        <label className={labelClasses} htmlFor="su-email">Email <span className="text-[var(--color-coral)]">*</span></label>
        <input id="su-email" type="email" required autoComplete="email" className={inputClasses} value={fields.email} onChange={(e) => set("email", e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClasses} htmlFor="su-password">Password <span className="text-[var(--color-coral)]">*</span></label>
          <PasswordInput id="su-password" value={fields.password} onChange={(e) => set("password", e.target.value)} autoComplete="new-password" />
        </div>
        <div>
          <label className={labelClasses} htmlFor="su-confirm">Confirm Password <span className="text-[var(--color-coral)]">*</span></label>
          <PasswordInput id="su-confirm" value={fields.confirmPassword} onChange={(e) => set("confirmPassword", e.target.value)} autoComplete="new-password" />
        </div>
      </div>

      <div className="border-t border-[var(--color-line)] pt-4">
        {role === "teacher" ? (
          <TeacherProfileFields
            idPrefix="su" school={fields.school} professionalField={professionalField} other={professionalOther} errors={fieldErrors}
            onSchoolChange={(v) => { set("school", v); setFieldErrors((e) => ({ ...e, school: undefined })); }}
            onProfessionalFieldChange={(v) => { setProfessionalField(v); setFieldErrors((e) => ({ ...e, professionalField: undefined })); }}
            onOtherChange={setProfessionalOther}
          />
        ) : (
        <div>
          <label className={labelClasses} htmlFor="su-school">School</label>
          <input id="su-school" className={inputClasses} value={fields.school} onChange={(e) => set("school", e.target.value)} />
        </div>
        )}
        <div className="mt-3">
          <label className={labelClasses} htmlFor="su-country">Country</label>
          <CountrySelect id="su-country" value={fields.country} onChange={(v) => set("country", v)} />
        </div>
        <div className="mt-3">
          <label className={labelClasses} htmlFor="su-grade">Class</label>
          <select id="su-grade" className={inputClasses} value={fields.classGrade} onChange={(e) => set("classGrade", e.target.value)}>
            <option value="">Select class</option>
            <option value="DP1">DP1</option>
            <option value="DP2">DP2</option>
          </select>
        </div>
        <div className="mt-3">
          <CurriculumField role={role} idPrefix="su-curriculum" value={curricula} other={curriculumOther} onChange={setCurricula} onOtherChange={setCurriculumOther} />
        </div>
      </div>

      {error && <p role="alert" className="text-xs text-[var(--color-coral)]">{error}</p>}
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Account"}
      </Button>
    </form>
  );
}
