#!/usr/bin/env npx tsx
import { readFileSync, existsSync } from "fs";
import { join } from "path";

const LEADS_FILE = join(import.meta.dirname, "..", "leads", "all-leads.json");

function main() {
  if (!existsSync(LEADS_FILE)) {
    console.log("No leads found. Run scripts/find-leads.ts first.");
    return;
  }

  const leads = JSON.parse(readFileSync(LEADS_FILE, "utf-8"));
  
  const stats = {
    new: leads.filter((l: any) => l.status === "new").length,
    crawled: leads.filter((l: any) => l.status === "crawled").length,
    contacted: leads.filter((l: any) => l.status === "contacted").length,
    closed: leads.filter((l: any) => l.status === "closed").length,
  };

  console.log(`\n📊  AURORA DENTAL AI - DASHBOARD`);
  console.log(`═`.repeat(40));
  console.log(`  New Leads:       ${stats.new}`);
  console.log(`  Ready to Pitch:  ${stats.crawled}  <-- Run Email Script`);
  console.log(`  Outreach Sent:   ${stats.contacted}`);
  console.log(`  Deals Won:       ${stats.closed}`);
  console.log(`═`.repeat(40));

  console.log(`\n🚀  NEXT ACTIONS:`);
  
  const ready = leads.filter((l: any) => l.status === "crawled").slice(0, 5);
  if (ready.length > 0) {
    console.log(`\n[READY TO EMAIL]`);
    ready.forEach((l: any) => {
      console.log(`  ○ ${l.name.padEnd(25)} | Gap: ${l.opportunity.split(',')[0]}`);
    });
  }

  const needsCrawl = leads.filter((l: any) => l.status === "new").slice(0, 5);
  if (needsCrawl.length > 0) {
    console.log(`\n[NEEDS CRAWLING]`);
    needsCrawl.forEach((l: any) => {
      console.log(`  ○ ${l.website}`);
    });
  }

  console.log(`\n💡 Tip: Run 'npx tsx scripts/generate-emails.ts' to draft pitches.`);
}

main();
