"use client";
import { createContext, useContext } from "react";
import type { SapphireAccessView } from "@/lib/assistant/access";

// Shared with the shell's assistant entitlement; deny use when the shell has no access information.
export const AssistantAccessContext = createContext<{ access: SapphireAccessView; configured: boolean } | null>(null);
export function useAssistantAccess() { return useContext(AssistantAccessContext); }
