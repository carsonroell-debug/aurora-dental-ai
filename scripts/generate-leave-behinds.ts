#!/usr/bin/env npx tsx
/**
 * Generate leave-behind cards for walk-in pitches.
 * Creates a single printable HTML page with one card per lead,
 * each with a QR code linking to their personalized demo.
 *
 * Usage: npx tsx scripts/generate-leave-behinds.ts
 * Output: leads/leave-behinds.html (open in browser → print)
 */

import { readFileSync, writeFileSync } from "fs";
import { join } from "path";
import QRCode from "qrcode";

const LEADS_FILE = join(import.meta.dirname, "..", "leads", "all-leads.json");
const OUTPUT_FILE = join(import.meta.dirname, "..", "leads", "leave-behinds.html");
const BASE_URL = "https://aurora-dental-ai.vercel.app";

interface Lead {
  name: string;
  website: string;
  phone: string;
  opportunity: string;
  status: string;
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 30);
}

async function main() {
  const leads: Lead[] = JSON.parse(readFileSync(LEADS_FILE, "utf-8"));
  const crawled = leads.filter(
    (l) => l.status === "crawled" && l.name !== "123Dentist"
  );

  console.log(`Generating leave-behinds for ${crawled.length} leads...\n`);

  const cards: string[] = [];

  for (const lead of crawled) {
    const slug = slugify(lead.name);
    // For now, use the main site with clinic selector — in production these would be dynamic IDs
    const demoUrl = `${BASE_URL}/?demo=${slug}`;
    const qrDataUrl = await QRCode.toDataURL(demoUrl, {
      width: 200,
      margin: 1,
      color: { dark: "#1e3a5f", light: "#ffffff" },
    });

    const gaps = lead.opportunity
      .split(", ")
      .map((g) => `<span class="gap">${g}</span>`)
      .join(" ");

    cards.push(`
      <div class="card">
        <div class="card-left">
          <div class="brand">Aurora Dental AI</div>
          <div class="clinic-name">${lead.name}</div>
          <div class="tagline">Your 24/7 AI Patient Coordinator</div>
          <div class="pitch">
            I built a custom AI assistant trained on <strong>${lead.website}</strong>.
            It answers patient questions, captures leads, and handles after-hours inquiries — all automatically.
          </div>
          <div class="gaps">
            <div class="gaps-label">Opportunities we found:</div>
            ${gaps}
          </div>
          <div class="cta">
            <strong>Try it now:</strong> Scan the QR code or visit the link below
          </div>
          <div class="url">${demoUrl}</div>
          <div class="contact">
            Carson Roell &bull; Local Automation Partners<br/>
            carson.roell@gmail.com &bull; Aurora, ON
          </div>
        </div>
        <div class="card-right">
          <img src="${qrDataUrl}" alt="QR Code" class="qr" />
          <div class="scan-label">Scan to see<br/>your AI assistant</div>
          <div class="price-box">
            <div class="price-from">Starting at</div>
            <div class="price">$99<span>/mo</span></div>
            <div class="price-note">Cancel anytime</div>
          </div>
        </div>
      </div>
    `);

    console.log(`  ✓ ${lead.name} → ${demoUrl}`);
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Aurora Dental AI — Leave Behinds</title>
<style>
  @page { size: letter; margin: 0.5in; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: -apple-system, 'Segoe UI', sans-serif; background: #f1f5f9; padding: 20px; }
  h1 { text-align: center; color: #1e293b; margin-bottom: 10px; font-size: 22px; }
  .subtitle { text-align: center; color: #64748b; margin-bottom: 30px; font-size: 13px; }

  .card {
    display: flex;
    background: white;
    border: 2px solid #e2e8f0;
    border-radius: 16px;
    overflow: hidden;
    margin-bottom: 24px;
    page-break-inside: avoid;
    max-width: 720px;
    margin-left: auto;
    margin-right: auto;
    box-shadow: 0 1px 3px rgba(0,0,0,0.06);
  }

  .card-left {
    flex: 1;
    padding: 24px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .card-right {
    width: 200px;
    background: linear-gradient(135deg, #0f172a, #1e3a5f);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 20px;
    gap: 12px;
  }

  .brand {
    font-size: 10px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 2px;
    color: #3b82f6;
  }

  .clinic-name {
    font-size: 20px;
    font-weight: 800;
    color: #0f172a;
    line-height: 1.2;
  }

  .tagline {
    font-size: 12px;
    color: #3b82f6;
    font-weight: 600;
  }

  .pitch {
    font-size: 11px;
    color: #475569;
    line-height: 1.5;
    margin-top: 4px;
  }

  .gaps {
    margin-top: 4px;
  }

  .gaps-label {
    font-size: 9px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 1px;
    color: #94a3b8;
    margin-bottom: 4px;
  }

  .gap {
    display: inline-block;
    background: #fef3c7;
    color: #92400e;
    font-size: 10px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 20px;
    margin-right: 4px;
    margin-bottom: 2px;
  }

  .cta {
    font-size: 11px;
    color: #1e293b;
    margin-top: 4px;
  }

  .url {
    font-size: 9px;
    color: #3b82f6;
    word-break: break-all;
    font-family: monospace;
  }

  .contact {
    font-size: 9px;
    color: #94a3b8;
    margin-top: auto;
    padding-top: 8px;
    border-top: 1px solid #f1f5f9;
  }

  .qr {
    width: 140px;
    height: 140px;
    border-radius: 12px;
    border: 3px solid rgba(255,255,255,0.2);
  }

  .scan-label {
    color: white;
    font-size: 11px;
    font-weight: 700;
    text-align: center;
    line-height: 1.3;
    opacity: 0.9;
  }

  .price-box {
    background: rgba(255,255,255,0.1);
    border: 1px solid rgba(255,255,255,0.2);
    border-radius: 10px;
    padding: 8px 16px;
    text-align: center;
  }

  .price-from {
    font-size: 8px;
    color: rgba(255,255,255,0.6);
    text-transform: uppercase;
    letter-spacing: 1px;
    font-weight: 700;
  }

  .price {
    font-size: 28px;
    font-weight: 900;
    color: white;
  }

  .price span {
    font-size: 12px;
    font-weight: 500;
    opacity: 0.7;
  }

  .price-note {
    font-size: 8px;
    color: rgba(255,255,255,0.5);
    font-weight: 600;
  }

  @media print {
    body { background: white; padding: 0; }
    .card { box-shadow: none; border: 1px solid #ddd; }
    h1, .subtitle { display: none; }
  }
</style>
</head>
<body>
  <h1>Aurora Dental AI — Walk-In Leave Behinds</h1>
  <p class="subtitle">Print this page (Ctrl+P) — one card per lead. Cut and hand out during walk-in pitches.</p>
  ${cards.join("\n")}
</body>
</html>`;

  writeFileSync(OUTPUT_FILE, html);
  console.log(`\n✓ Generated ${cards.length} cards → ${OUTPUT_FILE}`);
  console.log("  Open in browser and print (Ctrl+P)");
}

main().catch(console.error);
