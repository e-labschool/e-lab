import { createContext, useContext, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

export const AdminBackContext = createContext(null);

// Only allow a return to an internal admin route. The history index ensures
// an editor opened from a list goes back to that entry rather than pushing
// an extra list/editor pair or leaving the application on a direct link.
export function adminReturnState(location) {
  return { adminReturn: location.pathname + location.search, adminReturnIndex: window.history.state?.idx };
}
export function backToAdmin(navigate, location, fallback = "/admin") {
  const state = location.state;
  const path = state?.adminReturn;
  const safe = typeof path === "string" && /^\/admin(?:\/|\?|$)/.test(path) && !path.includes("\\");
  const index = window.history.state?.idx;
  if (safe && Number.isInteger(index) && Number.isInteger(state.adminReturnIndex) && index === state.adminReturnIndex + 1) {
    navigate(-1);
  } else {
    navigate(safe ? path : fallback, { replace: true, state: { adminReturned: true } });
  }
}
export function useAdminBack(fallback) {
  const navigate = useNavigate();
  const location = useLocation();
  return () => backToAdmin(navigate, location, fallback);
}
export function useRegisterAdminBack(handler) {
  const register = useContext(AdminBackContext);
  useEffect(() => {
    if (!register || !handler) return;
    return register(handler);
  }, [register, handler]);
}
