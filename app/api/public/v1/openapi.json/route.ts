// GET /api/public/v1/openapi.json: the public API as an OpenAPI 3.1 file (lib/openapi.ts).
import { handler, json, methodNotAllowed, preflight, siteBase } from "@/components/devtools/publicApi";
import { openApi } from "@/lib/openapi";

export const dynamic = "force-dynamic";

export const GET = handler<unknown>(async (req) => json(openApi(siteBase(req))));
export const OPTIONS = preflight;
export const POST = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
