import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "../supabaseClient.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { DEFAULT_ACCESS_CONFIG } from "./accessPolicy.js";
import { fetchAccessConfig, fetchSimulationOverrides } from "./accessConfigService.js";
import { SIMULATION_CATALOGUE, applyAccessOverrides } from "../../data/simulationCatalogue.js";

// Provides the site access config + per-simulation overrides to the whole app, and the merged catalogue.
//
// Before anything has loaded (and whenever Supabase / the settings columns / the simulation_access table are missing or
// error) the value is DEFAULT_ACCESS_CONFIG + the catalogue defaults, i.e. "everything is free" -- so the first paint is
// already correct and nothing flickers into a locked state.  Results are cached for the page's lifetime; call refresh()
// after an admin change.
const AccessConfigContext = createContext({
  config: DEFAULT_ACCESS_CONFIG,
  source: "default",
  overrides: {},
  overridesAvailable: false,
  catalogue: SIMULATION_CATALOGUE,
  loading: false,
  refresh: async () => {},
});

export function AccessConfigProvider({ children }) {
  const auth=useAuth({optional:true});
  const userId=auth?.user?.id,role=auth?.profile?.role,status=auth?.profile?.status;
  const [entitlementState,setEntitlementState]=useState(null);
  useEffect(()=>{let live=true;
    const refresh=async()=>{if(!userId||!supabase||status!=="active")return;
      if(role==="admin"){if(live)setEntitlementState({userId,entitlement:{plan:"premium"}});return;}
      try{const {data,error}=await supabase.from("user_access").select("plan,starts_at,expires_at").eq("user_id",userId).maybeSingle();
        if(live)setEntitlementState({userId,entitlement:error||!data?null:{plan:data.plan,startsAt:data.starts_at,expiresAt:data.expires_at}});
      }catch{if(live)setEntitlementState({userId,entitlement:null});}
    };refresh();
    const timer=setInterval(refresh,60000);window.addEventListener("focus",refresh);
    return()=>{live=false;clearInterval(timer);window.removeEventListener("focus",refresh);};
  },[userId,role,status]);
  const entitlement=status==="active"&&entitlementState&&entitlementState.userId===userId?entitlementState.entitlement:null;
  const [state, setState] = useState({ config: DEFAULT_ACCESS_CONFIG, source: "default", overrides: {}, overridesAvailable: false, loading: true });

  const load = useCallback(async () => {
    const [cfg, ov] = await Promise.all([fetchAccessConfig(), fetchSimulationOverrides()]);
    setState({ config: cfg.config, source: cfg.source, overrides: ov.overrides, overridesAvailable: ov.available, loading: false });
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchAccessConfig(), fetchSimulationOverrides()]).then(([cfg, ov]) => {
      if (cancelled) return;
      setState({ config: cfg.config, source: cfg.source, overrides: ov.overrides, overridesAvailable: ov.available, loading: false });
    }).catch(() => { if (!cancelled) setState((s) => ({ ...s, loading: false })); });
    const timer=setInterval(load,60000);
    window.addEventListener("focus",load);
    return () => { cancelled = true;clearInterval(timer);window.removeEventListener("focus",load); };
  }, [load]);

  const catalogue = useMemo(() => applyAccessOverrides(SIMULATION_CATALOGUE, state.overrides), [state.overrides]);
  const value = useMemo(() => ({ ...state, catalogue, entitlement, entitlementLoading:Boolean(userId&&status==="active"&&entitlementState?.userId!==userId), refresh: load }), [state, catalogue, load, entitlement, userId, status, entitlementState]);
  return <AccessConfigContext.Provider value={value}>{children}</AccessConfigContext.Provider>;
}

/** { config, source, overrides, overridesAvailable, catalogue, loading, refresh } */
export const useAccessConfig = () => useContext(AccessConfigContext);

/** UI access context. Entitlements come from the existing RLS-protected user_access table, never from user metadata. */
export function useAccessContext() {
  const { config,entitlement,loading,entitlementLoading,source,overridesAvailable } = useAccessConfig();
  const auth=useAuth({optional:true}), user=auth?.user,profile=auth?.profile;
  return useMemo(() => ({ signedIn: Boolean(user&&profile?.status==="active"), role: profile?.role, entitlement, config, verified:source==="database"&&(!config.premiumEnabled||overridesAvailable), loading:loading||entitlementLoading }), [user, profile?.role, profile?.status, entitlement,config,loading,entitlementLoading,source,overridesAvailable]);
}
