import Anthropic from "@anthropic-ai/sdk";

export const config = { runtime: "edge" };

/** Fetch a page and strip it to readable text */
async function fetchPage(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": "LocalBot/1.0 (knowledge-base-builder)" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) return "";
  const html = await res.text();
  // Strip scripts, styles, tags → plain text
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<nav[\s\S]*?<\/nav>/gi, "")
    .replace(/<footer[\s\S]*?<\/footer>/gi, "")
    .replace(/<header[\s\S]*?<\/header>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#\d+;/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 15_000); // Cap at 15K chars per page
}

/** Discover key pages from a homepage */
function discoverPages(html: string, baseUrl: string): string[] {
  const linkRegex = /href=["']([^"']+)["']/gi;
  const found = new Set<string>();
  let match;

  while ((match = linkRegex.exec(html)) !== null) {
    try {
      const href = match[1];
      const absolute = href.startsWith("http")
        ? href
        : new URL(href, baseUrl).href;

      // Only same-domain links
      if (!absolute.startsWith(baseUrl.replace(/\/$/, ""))) continue;

      const lower = absolute.toLowerCase();
      // Target high-value pages
      if (
        lower.includes("about") ||
        lower.includes("service") ||
        lower.includes("contact") ||
        lower.includes("hour") ||
        lower.includes("team") ||
        lower.includes("doctor") ||
        lower.includes("dentist") ||
        lower.includes("staff") ||
        lower.includes("insurance") ||
        lower.includes("faq") ||
        lower.includes("price") ||
        lower.includes("fee") ||
        lower.includes("patient") ||
        lower.includes("new-patient") ||
        lower.includes("appointment") ||
        lower.includes("location") ||
        lower.includes("promo") ||
        lower.includes("special") ||
        lower.includes("offer")
      ) {
        found.add(absolute.split("#")[0].split("?")[0]);
      }
    } catch {
      // skip malformed URLs
    }
  }

  return [...found].slice(0, 8); // Max 8 subpages
}

const EXTRACTION_PROMPT = `You are an expert at extracting business information from website content.

Given the raw text from a local business website, extract a structured knowledge base. Be thorough but concise.

Return EXACTLY this format (fill in what you find, leave blank what you can't find):

# {Business Name} - {City}, {Province/State}

## Contact
- Address: {full address}
- Phone: {phone number}
- Email: {email}
- Website: {url}

## Hours
{List each day and hours, e.g. "Mon-Fri: 9am-5pm"}

## Services
{Bullet list of all services offered, grouped by category if possible}

## Team
{Names and titles of key staff/practitioners}

## Insurance & Payments
{What insurance they accept, payment plans, financing options}

## Key Selling Points
{What makes this business unique — awards, years of experience, special technology, promotions, etc.}

## FAQs
{Any FAQ content found on the site — common questions and answers}

RULES:
- Only include information actually found in the text. Never fabricate.
- If a section has no data, write "Not listed on website"
- Keep it factual and concise
- Include specific details (exact addresses, phone numbers, practitioner names)`;

export default async function handler(req: Request) {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    });
  }

  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: "ANTHROPIC_API_KEY not configured" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  const { url } = await req.json();
  if (!url) {
    return new Response(
      JSON.stringify({ error: "URL is required" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  // Normalize URL
  const baseUrl = url.startsWith("http") ? url : `https://${url}`;

  try {
    // 1. Fetch homepage HTML (raw, for link discovery)
    const homepageRes = await fetch(baseUrl, {
      headers: { "User-Agent": "LocalBot/1.0 (knowledge-base-builder)" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!homepageRes.ok) {
      return new Response(
        JSON.stringify({ error: `Could not reach ${baseUrl} (${homepageRes.status})` }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
    const homepageHtml = await homepageRes.text();

    // 2. Discover key subpages
    const subpages = discoverPages(homepageHtml, baseUrl);

    // 3. Fetch all pages in parallel (homepage + subpages)
    const pageTexts = await Promise.all(
      [baseUrl, ...subpages].map(async (pageUrl) => {
        const text = await fetchPage(pageUrl);
        return text ? `\n--- PAGE: ${pageUrl} ---\n${text}` : "";
      })
    );

    const allContent = pageTexts.join("\n").slice(0, 60_000); // Cap total at 60K chars

    // 4. Extract structured KB with Claude
    const client = new Anthropic({ apiKey });
    const extraction = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 2000,
      system: EXTRACTION_PROMPT,
      messages: [
        {
          role: "user",
          content: `Extract the business knowledge base from this website content:\n\n${allContent}`,
        },
      ],
    });

    const knowledgeBase =
      extraction.content[0].type === "text" ? extraction.content[0].text : "";

    // 5. Extract business name from the KB
    const nameMatch = knowledgeBase.match(/^# (.+?)(?:\s*[-–—]\s*.+)?$/m);
    const businessName = nameMatch ? nameMatch[1].trim() : new URL(baseUrl).hostname;

    // 6. Extract phone
    const phoneMatch = knowledgeBase.match(/Phone:\s*(.+)/i);
    const phone = phoneMatch ? phoneMatch[1].trim() : "";

    return new Response(
      JSON.stringify({
        businessName,
        phone,
        url: baseUrl,
        knowledgeBase,
        pagesScanned: 1 + subpages.length,
        subpagesFound: subpages,
      }),
      {
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: `Crawl failed: ${message}` }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
