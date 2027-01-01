import { NextRequest } from "next/server";
import { callGateway, failure, wrongOrigin } from "@/core/server";

export async function POST(request: NextRequest, { params }: { params: Promise<{ step: string }> }) {
  const wrong = wrongOrigin(request);
  if (wrong) return wrong;
  const { step } = await params;
  if (step !== "open" && step !== "accept") return failure(404, "NOT_FOUND", "Not found.");
  return callGateway(request, `staff/invitation/${step}`, { method: "POST", body: await request.text() });
}
