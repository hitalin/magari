import { requireAdmin } from "#lib/server/admin.ts";
import type { LayoutServerLoad } from "./$types";

// /admin より下は、運営者だけ。form action と +server.ts はこの load を通らないので、それぞれでも確かめている
export const load: LayoutServerLoad = ({ locals }) => requireAdmin(locals);
