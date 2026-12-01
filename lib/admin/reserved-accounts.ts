// Both the legacy account role and the current staff role reserve system-admin accounts.
export const nonReservedAdminAccountFilter = {
  role: { $ne: "SystemAdmin" },
  accountType: { $ne: "SystemAdmin" },
  platformRoles: { $ne: "SuperAdmin" },
} as const;
