export function deliveryFailure(error: unknown, attempts: number, now = Date.now()) {
  const failure = error as { kind?: string; status?: number; retryAfterSeconds?: number } | null;
  if (
    failure?.kind !== "provider_rejected" ||
    failure.status === undefined ||
    failure.status === 408 ||
    failure.status === 409 ||
    failure.status >= 500
  ) {
    return { state: "uncertain", reason: "provider_outcome_unknown" } as const;
  }
  if (failure.status === 429 && attempts < 8) {
    const delay = Math.max(failure.retryAfterSeconds ?? 0, 60 * 2 ** (attempts - 1));
    return {
      state: "retry",
      reason: "provider_rate_limit",
      availableAt: new Date(now + delay * 1000),
    } as const;
  }
  return {
    state: "failed",
    reason: failure.status === 429 ? "retry_limit" : "provider_rejected",
  } as const;
}

export async function attemptDelivery(send: () => Promise<string>, attempts: number) {
  try {
    return { state: "accepted", providerId: await send(), reason: "provider_accepted" } as const;
  } catch (error) {
    return deliveryFailure(error, attempts);
  }
}
