"use client";

import { Suspense, type ReactNode } from "react";
import { RoutePending } from "@/components/ui/RoutePending";

export function WorkspacePageBoundary({ children }: { children: ReactNode }) {
  return <Suspense fallback={<RoutePending />}>{children}</Suspense>;
}
