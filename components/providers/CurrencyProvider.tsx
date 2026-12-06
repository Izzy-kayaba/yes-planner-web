"use client";
// Purpose: implements components/providers/CurrencyProvider.tsx for the Yes Planner web application.

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import {
  currencyForCountry,
  defaultCurrency,
  formatMoney,
  formatStoredMoney,
  supportedCurrency,
  type SupportedCurrency,
} from "@/lib/currency";

type CurrencyContextValue = {
  currency: SupportedCurrency;
  displayMoney: (amountMinor: number) => string;
  displayStoredMoney: (amountMinor: number, storedCurrency?: SupportedCurrency) => string;
};

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const region = /^\/([a-z]{2})(?:\/|$)/i.exec(pathname)?.[1];
  const [detected, setDetected] = useState<SupportedCurrency>(
    region ? currencyForCountry(region) : defaultCurrency,
  );
  const currency = detected;

  useEffect(() => {
    let active = true;
    setDetected(region ? currencyForCountry(region) : defaultCurrency);
    fetch("/api/v1/currency")
      .then(async (response) => {
        if (!response.ok) return null;
        return response.json() as Promise<{ currency?: SupportedCurrency }>;
      })
      .then((profile) => {
        if (!active) return;
        setDetected(supportedCurrency(profile?.currency) ?? (region ? currencyForCountry(region) : defaultCurrency));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [region]);

  function displayMoney(amountMinor: number) {
    return formatMoney(amountMinor, currency);
  }

  function displayStoredMoney(amountMinor: number, storedCurrency?: SupportedCurrency) {
    return formatStoredMoney(amountMinor, storedCurrency, currency);
  }

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        displayMoney,
        displayStoredMoney,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (!context) throw new Error("useCurrency must be used inside CurrencyProvider.");
  return context;
}
