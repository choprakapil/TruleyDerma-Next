"use client";

import { createContext, useContext } from "react";
import staticContent from "../../lib/content";

const SiteContentContext = createContext(staticContent);

export function SiteContentProvider({ initialContent, children }) {
  return (
    <SiteContentContext.Provider value={initialContent || staticContent}>
      {children}
    </SiteContentContext.Provider>
  );
}

export function useSiteContent() {
  return useContext(SiteContentContext) || staticContent;
}
