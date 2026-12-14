import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import {
  getSidebarCollapsed,
  setSidebarCollapsedStorage,
} from '../utils/storage';

interface SidebarContextValue {
  sidebarCollapsed: boolean;
  toggleSidebarCollapsed: () => void;
}

const SidebarContext = createContext<SidebarContextValue | null>(null);

export const SidebarProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() =>
    getSidebarCollapsed()
  );

  const toggleSidebarCollapsed = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      setSidebarCollapsedStorage(next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ sidebarCollapsed, toggleSidebarCollapsed }),
    [sidebarCollapsed, toggleSidebarCollapsed]
  );

  return (
    <SidebarContext.Provider value={value}>
      {children}
    </SidebarContext.Provider>
  );
};

export function useSidebar(): SidebarContextValue {
  const ctx = useContext(SidebarContext);
  if (!ctx) {
    throw new Error('useSidebar must be used inside SidebarProvider');
  }
  return ctx;
}
