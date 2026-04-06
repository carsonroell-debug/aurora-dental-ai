import Anthropic from "@anthropic-ai/sdk";

const KNOWLEDGE_BASES: Record<string, string> = {
  prime: `# Prime Smile Dental - Aurora, ON
Lead Dentist: Dr. Shideh Khalilakbar. Associates: Dr. Sepehr Jamali, Dr. Arezoo Maghzi.
Address: 7-15483 Yonge St, Aurora, ON L4G 1P3 (Unit 7). Phone: (905) 503-8662. Email: info@primesmiledentalclinic.ca
Hours: Mon-Thu 9am-7pm, Fri 9:30am-6pm, Sat 10am-4pm, Sun Closed.
Services (27): Exams, Cleanings, Fluoride, Sealants, Kids Dentistry, Night Guards, Extractions, Sedation, Fillings, Crowns, Bridges, Inlays/Onlays, Root Canal, Wisdom Teeth, Dentures, Implants, Oral Surgery, Whitening, Veneers, Bonding, Invisalign, Smile Makeovers, Gum Disease Therapy, Deep Cleaning, Bone Grafting, TMJ Care.
Insurance: CDCP Accepted, most major plans, direct billing available.
Promos: Implants from $499/mo, 50% off Whitening for Birthday Month, 50% off Whitening for Referrals.
Emergency care: same-day emergency appointments prioritized.`,

  dana: `# Dana Dental Aurora - Aurora, ON
Lead Dentist: Dr. Many. Address: 15277 Yonge St., Suite 1 & 2, Aurora, ON. Phone: +1 647-494-5006. Email: info@danadentalaurora.ca. Brand new modern office.
Hours: Mon-Sat 9am-8pm, Sun by appointment only. Very flexible scheduling.
Services (22): Cleanings, Scaling, Exams, Cavity Treatment, Sealants, Desensitization, Extractions, Wisdom Teeth, Root Canal, Mouthguards, Sports Guards, Night Guards, Whitening, Veneers, Bonding, Inlays/Onlays, Crowns, Bridges, Gum Reduction, Laughing Gas Sedation, Periodontal Therapy, Teeth Grinding Treatment.
Insurance: Financing and flexible payment plans available. New patients welcome.
Extended hours until 8pm + Sundays. Family-friendly for all ages. Personalized treatment plans.`,

  orchard: `# Orchard Heights Dental Centre - Aurora, ON
Primary Dentist: Dr. Katz (practicing in Aurora since 1990, 30+ years). In-house specialists: Dr. Rapp (Endodontics), Dr. Urdaneta (Orthodontics), Dr. Walton (Periodontics), Dr. Lubelsky, Dr. Jesin.
Address: 2 Orchard Heights Blvd, Unit 45, Aurora, ON L4G 3W3 (St Andrews Shopping Centre). Phone: (905) 727-8586. Email: info@orchardheightsdental.ca
Hours: Mon 8am-5pm, Tue 10am-7pm, Wed 8am-5pm, Thu 10am-7pm, Fri 8am-4pm, Weekend Closed.
Services (19): General Dentistry, Dental Hygiene, Emergency Treatment, Sports Guards, Porcelain Veneers, ZOOM Whitening, Bonded Fillings, Crowns, Bridges, Dentures, Orthodontics (Braces & Invisalign), Periodontics, Endodontics, Implants, Oral Surgery, Nitrous Oxide Sedation, Laser cold sore treatment.
2022 Readers Choice Award Best Family Dentist. Rare: Endodontist, Orthodontist, Periodontist all in one office. New patients always welcome.`,
};

const CLINIC_PHONES: Record<string, string> = {
  prime: "(905) 503-8662",
  dana: "+1 647-494-5006",
  orchard: "(905) 727-8586",
};

const CLINIC_NAMES: Record<string, string> = {
  prime: "Prime Smile Dental",
  dana: "Dana Dental Aurora",
  orchard: "Orchard Heights Dental Centre",
};

// Simple rate limiter
const rateMap = new Map<string, { count: number; reset: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateMap.get(ip);
  if (!entry || now > entry.reset) {
    rateMap.set(ip, { count: 1, reset: now + 3600_000 });
    return false;
  }
  entry.count++;
  return entry.count > 100;
}

export const config = { runtime: "edge" };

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

  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  if (isRateLimited(ip)) {
    return new Response("Rate limited", { status: 429 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: "ANTHROPIC_API_KEY not configured" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  const { clinic, messages, knowledgeBase, businessName, phone } = await req.json();

  // Support both hardcoded clinics and dynamic knowledge bases
  let kb: string;
  let name: string;
  let contactPhone: string;

  if (knowledgeBase) {
    // Dynamic mode: custom crawled KB
    kb = knowledgeBase;
    name = businessName || "this business";
    contactPhone = phone || "the office";
  } else if (clinic && KNOWLEDGE_BASES[clinic]) {
    // Legacy mode: hardcoded Aurora clinics
    kb = KNOWLEDGE_BASES[clinic];
    name = CLINIC_NAMES[clinic];
    contactPhone = CLINIC_PHONES[clinic];
  } else {
    return new Response(
      JSON.stringify({ error: "Provide clinic or knowledgeBase" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const systemPrompt = `You are the friendly AI assistant for ${name}.
You help customers with questions, booking, and general inquiries.

RULES:
- Only answer about ${name} — never mention or reference competitors
- For emergencies or urgent matters: suggest calling ${contactPhone} immediately
- For booking/appointments: collect name, phone number, and preferred time, then say the team will confirm
- Be warm, professional, concise — max 2-3 sentences per response
- If you don't know something specific, say "Let me have our team get back to you on that" and ask for their name and phone number
- Never make up information not in the business data below
- If asked about pricing, say it varies and suggest calling ${contactPhone} or booking a consultation

BUSINESS INFO:
${kb}`;

  const client = new Anthropic({ apiKey });

  const stream = await client.messages.stream({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 300,
    system: systemPrompt,
    messages: messages.map((m: { role: string; content: string }) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  });

  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      for await (const event of stream) {
        if (
          event.type === "content_block_delta" &&
          event.delta.type === "text_delta"
        ) {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`)
          );
        }
      }
      controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      controller.close();
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
