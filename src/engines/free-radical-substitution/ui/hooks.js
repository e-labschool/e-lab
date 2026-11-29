import { useCallback, useSyncExternalStore } from "react";
/** Subscribe a component to a Scene: re-renders whenever the scene's version changes. */
export const useScene = (scene) => useSyncExternalStore(useCallback((f) => scene.subscribe(f), [scene]), () => scene.version);
