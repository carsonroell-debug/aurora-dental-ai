/**
 * Serves pre-crawled demo knowledge bases by slug.
 * GET /api/demo?slug=aurora-gateway-dental
 */

import demoLeads from "../src/lib/demo-leads.json";

export const config = { runtime: "edge" };

const demos = demoLeads as Record<
  string,
  { name: string; phone: string; knowledgeBase: string; website: string }
>;

export default async function handler(req: Request) {
  const url = new URL(req.url);
  const slug = url.searchParams.get("slug");

  if (!slug || !demos[slug]) {
    return new Response(
      JSON.stringify({
        error: "Demo not found",
        available: Object.keys(demos),
      }),
      { status: 404, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  }

  const demo = demos[slug];
  return new Response(JSON.stringify(demo), {
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
  });
}
