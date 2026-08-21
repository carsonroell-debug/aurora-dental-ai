#!/usr/bin/env npx tsx
import { readFileSync, writeFileSync } from "fs";
import { join } from "path";

const LEADS_FILE = join(import.meta.dirname, "..", "leads", "all-leads.json");

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30);
}

function main() {
  const args = process.argv.slice(2);
  const leadName = args.join(" ");

  if (!leadName) {
    console.log("Usage: npx tsx scripts/onboard.ts <Lead Name>");
    return;
  }

  const leads = JSON.parse(readFileSync(LEADS_FILE, "utf-8"));
  const idx = leads.findIndex((l: any) => l.name.toLowerCase().includes(leadName.toLowerCase()));

  if (idx === -1) {
    console.log(`Lead "${leadName}" not found.`);
    return;
  }

  const lead = leads[idx];
  lead.status = "closed";
  writeFileSync(LEADS_FILE, JSON.stringify(leads, null, 2));

  const slug = slugify(lead.name);
  const scriptTag = `<script 
  src="https://aurora-dental-ai.vercel.app/bot.js" 
  data-id="${slug}"
  data-business="${lead.name}"
></script>`;

  console.log(`\n🎉  ONBOARDING SUCCESS: ${lead.name}`);
  console.log(`═`.repeat(50));
  console.log(`1. Status updated to "Closed"`);
  console.log(`2. Give this code to the dentist or their web developer:`);
  console.log(`\n${scriptTag}\n`);
  console.log(`3. Billing Reminder: Set up their $99-$499/mo subscription.`);
  console.log(`═`.repeat(50));
}

main();
