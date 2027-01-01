import { NextRequest, NextResponse } from "next/server";
import { askGateway, failure } from "@/core/server";

/** Logos of partners are public. They come through here, so that pages load nothing from elsewhere. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const upstream = /^[0-9a-f]{64}$/.test(id)
    ? await askGateway(request, `branding/logos/${id}`).catch(() => undefined)
    : undefined;
  if (!upstream?.ok) return failure(404, "NOT_FOUND", "Not found.");
  return new NextResponse(await upstream.arrayBuffer(), {
    headers: { "content-type": "image/png", "cache-control": "private, max-age=86400, immutable" },
  });
}
