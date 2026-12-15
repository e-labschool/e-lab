import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import WelcomeHero from "../components/welcome/WelcomeHero.jsx";
import WelcomeStats from "../components/welcome/WelcomeStats.jsx";
import WelcomeTabs from "../components/welcome/WelcomeTabs.jsx";
import SignedInHome from "../components/welcome/SignedInHome.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import FaqSection from "../components/homepage/FaqSection.jsx";
import ClosingCta from "../components/homepage/ClosingCta.jsx";
import { scrollToId } from "../components/homepage/useLandingLinks.js";
import { useAccessConfig } from "../lib/access/AccessConfigContext.jsx";
import { showPremiumUi } from "../lib/access/accessPolicy.js";

// Built but only fetched / rendered while Premium is on, so it costs the initial load nothing today.
const PlansSection = lazy(() => import("../components/homepage/PlansSection.jsx"));

// Landing page (docs/mockups/00-landing-page.png).  The Plans section exists only while Premium is switched on.
export default function Home() {
  const { config } = useAccessConfig();
  const { hash } = useLocation();
  const { user, profile } = useAuth();
  const signedInRole = user && (profile?.role === "student" || profile?.role === "teacher") ? profile.role : null;
  const [demoRequested, setDemoRequested] = useState(false);

  // "Try a simulation": scroll the demo into view and ask it to start (it is the only thing that loads an engine).
  const tryDemo = useCallback(() => { setDemoRequested(true); scrollToId("demo"); }, []);

  // In-page nav links (/#simulations ...) -- the router does not scroll to hashes by itself.
  useEffect(() => {
    if (!hash) return;
    const id = hash.slice(1);
    const t = setTimeout(() => scrollToId(id), 0);
    return () => clearTimeout(t);
  }, [hash]);

  // Signed-in students and teachers get "Start learning" / "Start teaching" with a link to each part of their area.
  if (signedInRole) return <SignedInHome role={signedInRole} profile={profile} />;

  return (
    <>
      <WelcomeHero demoRequested={demoRequested} onTryDemo={tryDemo} />
      <WelcomeStats />
      <WelcomeTabs />
      {showPremiumUi(config) && <Suspense fallback={null}><PlansSection /></Suspense>}
      <FaqSection />
      <ClosingCta onTryDemo={tryDemo} />
    </>
  );
}
