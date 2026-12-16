import type { NextRequest } from "next/server";
import { handlePublic } from "@/server/public-api";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ path: string[] }> };

async function run(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  return handlePublic(req, path);
}

export const GET = run;
export const POST = run;
export const PATCH = run;
export const DELETE = run;
