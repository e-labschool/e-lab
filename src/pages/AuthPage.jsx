import { useEffect, useRef, useState } from "react";
import { useSearchParams, useNavigate, useLocation, Link } from "react-router-dom";
import { Eye, EyeOff, Loader2, GraduationCap, Presentation } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useSettings } from "../context/SettingsContext.jsx";
import Container from "../components/ui/Container.jsx";
import Wordmark from "../components/layout/Wordmark.jsx";
import CopyrightNotice from "../components/layout/CopyrightNotice.jsx";
import Button from "../components/ui/Button.jsx";
import SignupConfirmation from "../components/auth/SignupConfirmation.jsx";
import TeacherProfileFields from "../components/auth/TeacherProfileFields.jsx";
import { buildTeacherProfileMetadata, cleanSchoolName, SCHOOL_NAME_MAX } from "../data/teacherProfile.js";
import { validateSignupDetails, buildSignupCourse } from "../data/signupProfile.js";
import { Required, FieldError, SignupCountry, SignupCourseFields, TeacherCourseFields } from "../components/auth/SignupFields.jsx";
import "../components/auth/signup.css";
import { classifySignUp, savePending, loadPending, clearPending } from "../lib/signupFlow.js";

const inputClasses =
  "elab-ui-field elab-ui-filter w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2.5 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:border-[var(--color-indigo)] focus:outline-none focus:ring-2 focus:ring-[var(--color-indigo)]/30";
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
  // Header role/sign-in links may navigate while this same route is mounted.
  // Respond to an explicitly changed tab query without clearing pending signup.
  const tabQuery = searchParams.get("tab");
  useEffect(() => { setTab(tabQuery === "create-account" ? "create-account" : "sign-in"); }, [tabQuery, location.key]);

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
      params.set("tab", tab);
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

  if (tab === "create-account") return (
    <Container className="py-6 md:py-10">
      <section className="auth-create-shell" data-role={role}>
        <aside className="auth-create-art" aria-hidden="true"><div><img src="/branding/e-lab-logo-compact.png" alt="" className="h-11 w-auto rounded-md bg-white p-1"/><h2>{role === "teacher" ? "Bring science to life." : "Start your learning journey."}</h2></div></aside>
        <div className="auth-create-main">
          <div className="auth-create-header">
            <div><h1>Create your {role} account</h1><p className="auth-role-context">{role === "teacher" ? "Teacher Account" : "Student Account"}</p></div>
            <div className="auth-role-switch" aria-label="Account type">
              <button type="button" aria-pressed={role==="student"} aria-label="Signing up as a student instead?" onClick={()=>switchRole("student")}><GraduationCap size={19}/>Student</button>
              <button type="button" aria-pressed={role==="teacher"} aria-label="Signing up as a teacher instead?" onClick={()=>switchRole("teacher")}><Presentation size={18}/>Teacher</button>
            </div>
          </div>
          <CreateAccountForm key={role} role={role} onSignedUpPending={handleSignedUpPending}/>
          <p className="auth-bottom-link">Already have an account? <button type="button" onClick={()=>setTab("sign-in")}>Sign in</button></p>
        </div>
      </section>
      <CopyrightNotice/>
    </Container>
  );

  return (
    <>
      <section className="auth-signin-backdrop">
      <Container className="flex min-h-[calc(100vh-4rem)] items-center justify-center py-12">
      <div className="auth-signin-card w-full max-w-md rounded-lg border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-6 sm:p-8 shadow-sm">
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
      </section>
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
  const teacher=role==="teacher";
  const registrationOpen = teacher ? settings.allow_teacher_registration : settings.allow_student_registration;
  const navigate = useNavigate();
  const [fields,setFields]=useState({fullName:"",email:"",password:"",confirmPassword:"",school:"",country:"",classGrade:"",level:""});
  const [curricula,setCurricula]=useState([]);
  const [professionalField,setProfessionalField]=useState("");
  const [subject,setSubject]=useState("");
  const [teachingLevel,setTeachingLevel]=useState("");
  const [fieldErrors,setFieldErrors]=useState({});
  const [error,setError]=useState(null);
  const [loading,setLoading]=useState(false);
  const clear=key=>setFieldErrors(prev=>({...prev,[key]:undefined}));
  function set(key,value){ setFields(prev=>({...prev,[key]:value}));clear(key); }
  function selectCurricula(ids){
    if(ids[0]!==curricula[0])setFields(prev=>({...prev,classGrade:"",level:""}));
    setCurricula(ids);
    setFieldErrors(prev=>({...prev,curriculum:undefined,classGrade:undefined,level:undefined}));
  }
  async function handleSubmit(e) {
    e.preventDefault();setError(null);
    const errors=validateSignupDetails(role,fields,curricula,{professionalField,subject,teachingLevel});
    setFieldErrors(errors);
    const ids={school:"su-school",professionalField:"su-prof-field",fullName:"su-name",email:"su-email",country:"su-country",curriculum:"su-curriculum",classGrade:"su-grade",level:"su-level",subject:"su-subject",teachingLevel:"su-teaching-level"};
    const first=Object.keys(errors)[0];
    if(first){document.getElementById(ids[first])?.focus();return;}
    if(fields.password.length<8)return setError("Password must be at least 8 characters.");
    if(fields.password!==fields.confirmPassword)return setError("Passwords don't match.");
    setLoading(true);
    try {
      const metadata={
        full_name:fields.fullName.trim(),role,school:cleanSchoolName(fields.school),country:fields.country,
        ...(teacher?buildTeacherProfileMetadata({school:fields.school,professionalField}):{}),
        ...buildSignupCourse(role,curricula,fields,{subject,teachingLevel}),
      };
      const data=await signUp({email:fields.email.trim(),password:fields.password,metadata});
      if(classifySignUp(data)==="signed-in"){
        await fetchProfile(data.user.id);
        navigate(`/${role}`,{replace:true});return;
      }
      // Keep duplicate-address and confirmation-required responses indistinguishable.
      onSignedUpPending(fields.email.trim());
    }catch(err){setError(err.message||"Something went wrong creating your account.");}
    finally{setLoading(false);}
  }
  if(!isConfigured)return <p>Account creation isn't available yet — e-Lab isn't connected to an authentication service.</p>;
  if(!registrationOpen)return <p>{teacher?"Teacher":"Student"} registration is currently unavailable. Please check back later, or sign in if you already have an account.</p>;
  const input=(key,id,label,type="text",autoComplete)=>(
    <div className="auth-field">
      <label htmlFor={id}>{label} <Required/></label>
      <input id={id} type={type} required autoComplete={autoComplete} maxLength={key==="school"?SCHOOL_NAME_MAX:undefined} value={fields[key]} placeholder={key==="school"?"Enter your school's name":undefined} onChange={e=>set(key,e.target.value)} className="auth-input" aria-invalid={fieldErrors[key]?true:undefined} aria-describedby={fieldErrors[key]?id+"-error":undefined}/>
      <FieldError id={id} message={fieldErrors[key]}/>
    </div>
  );
  return <form onSubmit={handleSubmit} className="auth-signup-form" noValidate>
    <div className="auth-form-pair">{input("fullName","su-name","Full name","text","name")}{input("email","su-email","Email address","email","email")}</div>
    {teacher ? <>
      <TeacherProfileFields idPrefix="su" school={fields.school} professionalField={professionalField} errors={fieldErrors} onSchoolChange={v=>set("school",v)} onProfessionalFieldChange={v=>{setProfessionalField(v);clear("professionalField");}} onOtherChange={()=>{}} allowOtherDescription={false} labelClass="auth-label" inputPad="px-3 py-3"/>
      <SignupCountry value={fields.country} onChange={v=>set("country",v)} error={fieldErrors.country}/>
      <SignupCourseFields role={role} curricula={curricula} onCurricula={selectCurricula} fields={fields} set={set} errors={fieldErrors}/>
      <TeacherCourseFields subject={subject} onSubject={v=>{setSubject(v);clear("subject");}} teachingLevel={teachingLevel} onTeachingLevel={v=>{setTeachingLevel(v);clear("teachingLevel");}} errors={fieldErrors}/>
    </>:<>
      <div className="auth-form-pair">{input("school","su-school","School name","text","organization")}<SignupCountry value={fields.country} onChange={v=>set("country",v)} error={fieldErrors.country}/></div>
      <SignupCourseFields role={role} curricula={curricula} onCurricula={selectCurricula} fields={fields} set={set} errors={fieldErrors}/>
    </>}
    <div className="auth-form-pair">
      <div className="auth-field"><label htmlFor="su-password">Password <Required/></label><PasswordInput id="su-password" value={fields.password} onChange={e=>set("password",e.target.value)} autoComplete="new-password" placeholder="At least 8 characters"/></div>
      <div className="auth-field"><label htmlFor="su-confirm">Confirm password <Required/></label><PasswordInput id="su-confirm" value={fields.confirmPassword} onChange={e=>set("confirmPassword",e.target.value)} autoComplete="new-password" placeholder="Re-enter your password"/></div>
    </div>
    {error&&<p role="alert" className="auth-field-error">{error}</p>}
    <Button type="submit" className="w-full" disabled={loading}>{loading?<Loader2 className="h-4 w-4 animate-spin"/>:"Create Account"}</Button>
  </form>;
}
