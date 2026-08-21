#!/usr/bin/env npx tsx
/**
 * Cold Email Generator
 * 
 * Takes crawled leads and generates hyper-personalized email drafts
 * based on the "Opportunities" found.
 */

import { readFileSync, writeFileSync, existsSync } from "fs";
import { join } from "path";
import Anthropic from "@anthropic-ai/sdk";
import 'dotenv/config';

const LEADS_FILE = join(import.meta.dirname, "..", "leads", "all-leads.json");
const EMAILS_DIR = join(import.meta.dirname, "..", "leads", "drafts");

interface Lead {
  name: string;
  website: string;
  opportunity: string;
  status: string;
  area: string;
  email?: string;
}

const SYSTEM_PROMPT = `You are a world-class B2B sales copywriter specializing in local dental practices.
Your goal is to write a SHORT, non-spammy, helpful cold email to a dentist.

STRATEGY:
1. Mention their specific business name and town.
2. Mention the SPECIFIC gap found on their website (e.g. "no FAQ", "empty blog").
3. Tell them you ALREADY built a custom AI for them (don't ask for permission to build it, tell them it's ready to see).
4. Provide the demo link: https://aurora-dental-ai.vercel.app/?demo={SLUG}
5. Call to action: "Open to a 5-minute chat to see how this handles your after-hours leads?"

TONE: 
- Professional but "local neighbor" vibe. 
- No hype. No "revolutionary" or "game-changing". 
- Max 100 words.`;

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30);
}

async function generateEmail(lead: Lead, client: Anthropic) {
  const slug = slugify(lead.name);
  const demoUrl = `https://aurora-dental-ai.vercel.app/?demo=${slug}`;
  
  const prompt = `
  Business: ${lead.name}
  Location: ${lead.area}
  Website: ${lead.website}
  Gaps Found: ${lead.opportunity}
  Demo Link: ${demoUrl}
  
  Write a personalized cold email draft.`;

  const msg = await client.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 400,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: prompt }],
  });

  return msg.content[0].type === 'text' ? msg.content[0].text : '';
}

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("Error: ANTHROPIC_API_KEY not found in .env");
    process.exit(1);
  }

  if (!existsSync(EMAILS_DIR)) {
    import("fs").then(fs => fs.mkdirSync(EMAILS_DIR, { recursive: true }));
  }

  const leads: Lead[] = JSON.parse(readFileSync(LEADS_FILE, "utf-8"));
  const toDraft = leads.filter(l => l.status === "crawled").slice(0, 5); // Just do 5 at a time

  console.log(`\n📧 Generating ${toDraft.length} personalized email drafts...\n`);
  
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  for (const lead of toDraft) {
    console.log(`   ✍️  Drafting for ${lead.name}...`);
    const email = await generateEmail(lead, client);
    const fileName = `${slugify(lead.name)}.txt`;
    writeFileSync(join(EMAILS_DIR, fileName), email);
    console.log(`      ✓ Saved to leads/drafts/${fileName}`);
  }

  console.log("\n✨ Done! Review your drafts in the /leads/drafts folder.");
}

main().catch(console.error);
