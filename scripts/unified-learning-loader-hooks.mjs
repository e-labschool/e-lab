// Test-only: sibling context imports in the actual ProgressProvider and
// DisplaySettingsProvider must use the same mock user as LearnLessonPage.
export async function resolve(specifier,context,nextResolve) {
 if(specifier.endsWith("/AuthContext.jsx"))return {url:"elab-test:unified-auth",shortCircuit:true};
 return nextResolve(specifier,context);
}
export async function load(url,context,nextLoad){
 if(url==="elab-test:unified-auth")return {format:"module",shortCircuit:true,source:"export const useAuth=()=>globalThis.__rfAuth; export function AuthProvider({children}){return children;}"};
 return nextLoad(url,context);
}
