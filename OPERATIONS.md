# Aurora Dental AI - Operations Guide

This guide outlines how to implement the service for clients and what tasks to perform monthly to justify the subscription fee.

## 1. Implementation (The "Install")

To get a dentist live, you provide them with a single line of code.

### The Script Tag
You will host a small JavaScript widget (using a tool like Typebot, GHL, or a custom React build).
```html
<script src="https://your-cdn.com/aurora-dental-bot.js" data-id="CLIENT_ID"></script>
```

### The Setup Steps
1. **Knowledge Crawl:** Use Claude to read their existing website and summarize their services, hours, and location.
2. **Initial Training:** Add common dental FAQs (e.g., "Do you accept Manulife?", "Is there parking at your Aurora office?") to the bot's memory.
3. **Email Routing:** Set the bot to send all lead notifications to the office manager's email.

---

## 2. Monthly Recurring Tasks (Fulfillment)

Your goal is to provide **$1,000+ of value** for a $99-$499 fee.

### Week 1: Performance Review & AI Optimization
* **Task:** Read the chat logs from the previous month.
* **Goal:** Identify any questions the AI couldn't answer. Update the bot's knowledge base so it never misses that question again.
* **Why:** This makes the bot "smarter" over time, making it harder for the client to cancel.

### Week 2: Content Generation (For Professional/Elite Plans)
* **Task:** Use an AI agent (like your `sidekick`) to write 2-4 dental health tips.
* **Goal:** These should be "Aurora-focused" (e.g., "Winter Dental Care tips for Aurora residents").
* **Process:** Send the drafts to the dentist. Once approved, post them to their blog.

### Week 4: The "Monthly Win" Report
* **Task:** Send a simple 1-page PDF report.
* **Content:**
    * **Total Conversations:** (e.g., 52)
    * **Leads Captured:** (e.g., 12)
    * **Top Question:** (e.g., "Do you do emergency extractions?")
    * **Estimated Value:** (12 leads * $100/lead = $1,200 in potential revenue).
* **Why:** This is the most important part. It proves your service is "paying for itself."

---

## 3. Tech Stack Recommendations
* **Chatbot:** Typebot.io (Open source/easy) or GoHighLevel (for appointment sync).
* **Blog Generation:** Claude API + WordPress/Wix API.
* **Reporting:** Simple Google Sheets or a basic Canva template.
