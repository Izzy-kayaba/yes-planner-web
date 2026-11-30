// Purpose: implements app/(dashboard)/admin/platform/staff/page.tsx for the Yes Planner web application.
import { nonReservedAdminAccountFilter } from "@/lib/admin/reserved-accounts";
import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { AdminStaffPanel } from "@/features/admin/AdminStaffPanel";
import { PlatformPermissionMatrix } from "@/features/admin/PlatformPermissionMatrix";
import { requirePlatformPagePermission } from "@/lib/auth/platform-admin";
import { hasPlatformPermission } from "@/lib/auth/platform-permissions";
import { isPlatformStaffRole } from "@/lib/auth/roles";
import { ensureMongoIndexes, mongoDb } from "@/lib/mongodb";
import { ADMIN_TABLE_PAGE_SIZE, paginatedResult, parsePagination } from "@/lib/api/pagination";
import type { ObjectId } from "mongodb";

export const metadata: Metadata = { title: "Platform staff" };

export default async function AdminStaffPage() {
  const access = await requirePlatformPagePermission("platform_staff.view");
  const canManageStaff = hasPlatformPermission(access.permissions, "platform_staff.manage");
  const pagination = parsePagination(new URLSearchParams(), ADMIN_TABLE_PAGE_SIZE)!;
  const users = mongoDb.collection<{
    _id: ObjectId;
    name?: unknown;
    email?: unknown;
    role?: unknown;
    accountType?: unknown;
    platformRoles?: unknown;
  }>("user");
  let accounts: {
    _id: ObjectId;
    name?: unknown;
    email?: unknown;
    role?: unknown;
    accountType?: unknown;
    platformRoles?: unknown;
  }[] = [];
  let totalItems = 0;
  await ensureMongoIndexes();
  const platformUserFilter = {
    $and: [{ platformRoles: { $exists: true, $ne: [] } }, nonReservedAdminAccountFilter],
  };
  totalItems = await users.countDocuments(platformUserFilter);
  accounts = await users
    .find(platformUserFilter, {
      projection: { name: 1, email: 1, role: 1, accountType: 1, platformRoles: 1 },
    })
    .sort({ createdAt: -1, _id: -1 })
    .limit(pagination.pageSize)
    .toArray();
  const items = accounts.map((user) => ({
    id: String(user._id),
    name: String(user.name ?? ""),
    email: String(user.email ?? ""),
    accountType: String(user.accountType ?? user.role ?? ""),
    platformRoles: [
      ...new Set([
        ...(Array.isArray(user.platformRoles)
          ? user.platformRoles.filter(isPlatformStaffRole)
          : []),
      ]),
    ],
  }));
  return (
    <div className="section-stack">
      <PageHeader
        eyebrow="Platform"
        title="Platform staff"
        description={
          canManageStaff
            ? "Create platform users and manage their roles."
            : "View platform users and their assigned roles."
        }
      />
      <AdminStaffPanel
        initialAccounts={items}
        initialPagination={paginatedResult(items, 1, pagination.pageSize, totalItems).pagination}
        canManageStaff={canManageStaff}
      />
      <PlatformPermissionMatrix />
    </div>
  );
}
