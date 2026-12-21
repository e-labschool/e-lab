import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { portalTabs } from "../../data/portalNavigation.js";
import CurriculumSubjectSelect from "../../pages/student/CurriculumSubjectSelect.jsx";
import "./signedInHome.css";

export default function SignedInHome({ role }) {
  const { profile, user } = useAuth();
  const teacher = role === "teacher";
  const first = (profile?.full_name || user?.user_metadata?.full_name || "").trim().split(/\s+/).filter(w=>!(/^(mr|mrs|ms|miss|dr|prof)\.?$/i.test(w)))[0] || "";
  const ib = /ib diploma/i.test(profile?.curriculum || "");
  const course = [profile?.curriculum, teacher && user?.user_metadata?.subject_taught, !teacher && profile?.grade_or_class, !teacher && ib && profile?.level].filter(Boolean).join(" · ");
  const setup = !teacher && !["SL","HL"].includes(profile?.level);
  return (
    <section className="portal-home" aria-labelledby="home-title" data-signed-in-home={role} data-role={role}>
      <div className="portal-welcome-hero">
        <div className="portal-welcome-art" aria-hidden="true"/>
        <div className="portal-welcome-copy">
          {course && <span className="portal-course">{course}</span>}
          <h1 id="home-title">{first ? `Welcome, ${first}!` : "Welcome!"}</h1>
          <p>{teacher ? "What are we teaching today?" : "What would you like to learn today?"}</p>
        </div>
      </div>
      {setup ? <div className="portal-legacy-setup"><CurriculumSubjectSelect/></div> :
      <div className="portal-card-grid">
        {portalTabs(role).map(({to,icon:Icon,label,tone,art,text,action},i)=> (
          <Link key={to} to={to} data-tone={tone} className="portal-welcome-card portal-tone" data-testid="welcome-card" data-feature={teacher&&i===0 ? "true":undefined}>
            <img src={`/dashboard/${art}.webp`} alt="" draggable="false" className="portal-card-art" />
            <div className="portal-card-copy">
              <div className="portal-card-heading"><span className="portal-card-icon"><Icon size={24} aria-hidden="true"/></span><h2>{label}</h2></div>
              <p>{text}</p>
              <span className="portal-card-action">{action}<ArrowRight size={17} aria-hidden="true"/></span>
            </div>
          </Link>
        ))}
      </div>}
    </section>
  );
}
