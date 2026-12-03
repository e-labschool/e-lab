import { useContext } from "react";
import { AuthContext } from "../../context/AuthContext.jsx";
// The signed-in user's id, or "guest" outside an AuthProvider (tests / previews).
export const useDeckUserId = () => useContext(AuthContext)?.user?.id ?? "guest";
