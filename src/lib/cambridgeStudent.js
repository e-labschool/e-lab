import { loadUserScopedValue, saveUserScopedValue } from "./userScopedStorage.js";
// AS & A Level students.  The database level column only holds SL/HL today, so an AS/A student is saved with the stand-in "SL"
// and their real level (AS / A) is initially read from grade_or_class. Existing device preferences are retained.
export const isCambridgeProfile = (profile) => /cambridge as & a level/i.test(String(profile?.curriculum ?? ""));
export const CIE_LEVELS = [{ id: "AS", title: "AS Level", description: "Topics 1 to 22 of the 9701 syllabus." }, { id: "A", title: "A Level", description: "Topics 23 to 37 of the 9701 syllabus." }];
export const loadCieLevel = (userId, profile) => { const v = loadUserScopedValue(userId, "student:cie-level", profile?.grade_or_class === "A Level" ? "A" : "AS"); return v === "A" ? "A" : "AS"; };
export const saveCieLevel = (userId, level) => saveUserScopedValue(userId, "student:cie-level", level === "A" ? "A" : "AS");
