import { createContext, useCallback, useContext, useState } from "react";

const NavigationContext = createContext(null);

/**
 * When chat computes a route, it enqueues payload here; MapPage applies it to the map.
 */
export function NavigationProvider({ children }) {
  const [pendingRoute, setPendingRoute] = useState(null);

  const enqueueRouteFromChat = useCallback((payload) => {
    setPendingRoute(payload);
  }, []);

  const clearPendingRoute = useCallback(() => {
    setPendingRoute(null);
  }, []);

  return (
    <NavigationContext.Provider value={{ pendingRoute, enqueueRouteFromChat, clearPendingRoute }}>
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigation() {
  const ctx = useContext(NavigationContext);
  if (!ctx) throw new Error("useNavigation must be used within NavigationProvider");
  return ctx;
}
