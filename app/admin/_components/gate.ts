import { redirect } from "next/navigation";
import { currentAdmin, roleCan, type AdminRole, type AdminUser, type Capability } from "@/lib/adminRoles";

/**
 * Server-side admin check. Call it at the top of every admin page as well as the layout:
 * Next renders layouts and pages in parallel, so a layout-only redirect can still stream page data.
 */
export async function adminOrRedirect(next = "/admin") {
  return adminRoleOrRedirect(next);
}

/** The admin with their role (owner | admin | support). Not signed in → login; two-step code due → /admin-check; missing `need` → /admin?denied=1. */
export async function adminRoleOrRedirect(next = "/admin", need?: Capability | AdminRole): Promise<AdminUser> {
  let admin: AdminUser | null = null;
  let to = "/login";
  try {
    admin = await currentAdmin();
  } catch (e) {
    if ((e as { code?: string })?.code === "two_step") to = "/admin-check";
  }
  if (!admin) redirect(`${to}?next=${encodeURIComponent(next)}`);
  if (need && !roleCan(admin.adminRole, need)) redirect("/admin?denied=1");
  return admin;
}
