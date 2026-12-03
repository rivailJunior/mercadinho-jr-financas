"use client";

import { usePathname } from "next/navigation";

export const AppChrome = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname();
  if (pathname.startsWith("/login")) return null;
  return <>{children}</>;
};
