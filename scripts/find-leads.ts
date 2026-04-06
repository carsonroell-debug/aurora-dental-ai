#!/usr/bin/env npx tsx
/**
 * Dentist Lead Finder — Aurora, Newmarket, Richmond Hill
 *
 * Uses Google Maps search results (via web scraping) to find dental clinics,
 * then auto-crawls each website to build a knowledge base.
 *
 * Usage:
 *   npx tsx scripts/find-leads.ts                    # find new leads
 *   npx tsx scripts/find-leads.ts --crawl            # find + auto-crawl websites
 *   npx tsx scripts/find-leads.ts --area "King City"  # search a specific area
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { join } from "path";

const AREAS = [
  "Aurora, Ontario",
  "Newmarket, Ontario",
  "Richmond Hill, Ontario",
];

const SEARCH_QUERIES = [
  "dentist",
  "dental clinic",
  "family dentist",
  "cosmetic dentist",
  "dental office",
];

const LEADS_DIR = join(import.meta.dirname, "..", "leads");
const LEADS_FILE = join(LEADS_DIR, "all-leads.json");

interface Lead {
  name: string;
  website: string;
  phone: string;
  address: string;
  area: string;
  rating: number;
  reviews: number;
  status: "new" | "crawled" | "contacted" | "pitched" | "closed" | "lost";
  crawledAt?: string;
  knowledgeBase?: string;
  pagesScanned?: number;
  opportunity?: string;
  addedAt: string;
}

function loadLeads(): Lead[] {
  if (!existsSync(LEADS_FILE)) return [];
  return JSON.parse(readFileSync(LEADS_FILE, "utf-8"));
}

function saveLeads(leads: Lead[]) {
  mkdirSync(LEADS_DIR, { recursive: true });
  writeFileSync(LEADS_FILE, JSON.stringify(leads, null, 2));
}

/**
 * Search for dentists using Google's public search (no API key needed).
 * Extracts business names, websites, phones from search results.
 */
async function searchDentists(area: string): Promise<Partial<Lead>[]> {
  const results: Partial<Lead>[] = [];

  for (const query of SEARCH_QUERIES) {
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(
      `${query} in ${area}`
    )}&num=20`;

    try {
      const res = await fetch(searchUrl, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Accept-Language": "en-US,en;q=0.9",
        },
      });

      const html = await res.text();

      // Extract business names and websites from search results
      // Look for dental-related domains in search results
      const urlRegex = /https?:\/\/(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})/gi;
      const urls = new Set<string>();
      let match;

      while ((match = urlRegex.exec(html)) !== null) {
        const domain = match[1].toLowerCase();
        // Filter for dental-related domains or local business sites
        if (
          (domain.includes("dent") ||
            domain.includes("smile") ||
            domain.includes("oral") ||
            domain.includes("tooth") ||
            domain.includes("teeth")) &&
          !domain.includes("google") &&
          !domain.includes("yelp") &&
          !domain.includes("yellowpages") &&
          !domain.includes("ratemds") &&
          !domain.includes("facebook") &&
          !domain.includes("instagram") &&
          !domain.includes("wikipedia") &&
          !domain.includes("healthgrades")
        ) {
          urls.add(domain);
        }
      }

      for (const domain of urls) {
        results.push({
          name: domain.replace(/\.ca$|\.com$/, "").replace(/-/g, " "),
          website: domain,
          area,
          status: "new",
          addedAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      console.error(`  Search failed for "${query} in ${area}": ${err}`);
    }

    // Small delay between searches
    await new Promise((r) => setTimeout(r, 1500));
  }

  return results;
}

/**
 * Auto-crawl a lead's website using the crawl API endpoint.
 */
async function crawlLead(
  lead: Lead,
  apiBase: string
): Promise<Lead> {
  try {
    const res = await fetch(`${apiBase}/api/crawl`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: lead.website }),
    });

    if (!res.ok) {
      console.error(`  Crawl failed for ${lead.website}: ${res.status}`);
      return lead;
    }

    const data = await res.json();
    lead.name = data.businessName || lead.name;
    lead.phone = data.phone || lead.phone;
    lead.knowledgeBase = data.knowledgeBase;
    lead.pagesScanned = data.pagesScanned;
    lead.crawledAt = new Date().toISOString();
    lead.status = "crawled";

    // Auto-detect opportunities
    const kb = (data.knowledgeBase || "").toLowerCase();
    const opportunities: string[] = [];
    if (!kb.includes("faq")) opportunities.push("No FAQ section");
    if (!kb.includes("blog")) opportunities.push("No blog");
    if (kb.includes("not listed")) opportunities.push("Missing info on website");
    if (!kb.includes("online booking") && !kb.includes("book online"))
      opportunities.push("No online booking mentioned");
    lead.opportunity = opportunities.join(", ") || "Website looks complete — pitch on 24/7 AI assistant";

    return lead;
  } catch (err) {
    console.error(`  Crawl error for ${lead.website}: ${err}`);
    return lead;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const shouldCrawl = args.includes("--crawl");
  const customArea = args.find((_, i) => args[i - 1] === "--area");
  const apiBase =
    args.find((_, i) => args[i - 1] === "--api") ||
    "https://aurora-dental-ai.vercel.app";

  const areas = customArea ? [customArea] : AREAS;
  const existing = loadLeads();
  const existingDomains = new Set(existing.map((l) => l.website));

  console.log(`\n🔍 Dentist Lead Finder`);
  console.log(`   Areas: ${areas.join(", ")}`);
  console.log(`   Existing leads: ${existing.length}`);
  console.log(`   Crawl mode: ${shouldCrawl ? "ON" : "OFF"}\n`);

  let newLeads: Lead[] = [];

  for (const area of areas) {
    console.log(`\n📍 Searching: ${area}`);
    const found = await searchDentists(area);
    const fresh = found.filter((l) => !existingDomains.has(l.website!));
    console.log(
      `   Found ${found.length} results, ${fresh.length} new`
    );

    for (const f of fresh) {
      const lead: Lead = {
        name: f.name || "Unknown",
        website: f.website || "",
        phone: f.phone || "",
        address: f.address || "",
        area: f.area || area,
        rating: f.rating || 0,
        reviews: f.reviews || 0,
        status: "new",
        addedAt: new Date().toISOString(),
      };

      if (shouldCrawl && lead.website) {
        console.log(`   🔄 Crawling ${lead.website}...`);
        const crawled = await crawlLead(lead, apiBase);
        newLeads.push(crawled);
        console.log(
          `      ✓ ${crawled.name} — ${crawled.pagesScanned || 0} pages — ${crawled.opportunity || "OK"}`
        );
        // Delay between crawls
        await new Promise((r) => setTimeout(r, 2000));
      } else {
        newLeads.push(lead);
      }

      existingDomains.add(lead.website);
    }
  }

  // Merge and save
  const allLeads = [...existing, ...newLeads];
  saveLeads(allLeads);

  // Summary
  console.log(`\n${"═".repeat(60)}`);
  console.log(`  LEAD FINDER SUMMARY`);
  console.log(`${"═".repeat(60)}`);
  console.log(`  New leads found:  ${newLeads.length}`);
  console.log(`  Total leads:      ${allLeads.length}`);
  console.log(`  Crawled:          ${allLeads.filter((l) => l.status === "crawled").length}`);
  console.log(`  Ready to pitch:   ${allLeads.filter((l) => l.status === "crawled" && l.knowledgeBase).length}`);

  if (newLeads.length > 0) {
    console.log(`\n  New leads:`);
    for (const l of newLeads) {
      const status = l.status === "crawled" ? "✓" : "○";
      console.log(`    ${status} ${(l.name || l.website).padEnd(35)} ${l.area}`);
      if (l.opportunity) console.log(`      💡 ${l.opportunity}`);
    }
  }

  console.log(
    `\n  Next: Review leads in ${LEADS_FILE}`
  );
  if (!shouldCrawl) {
    console.log(`  Run with --crawl to auto-build knowledge bases`);
  }
  console.log();
}

main().catch(console.error);
