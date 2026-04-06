import { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  ShieldCheck,
  Calendar,
  TrendingUp,
  MapPin,
  Send,
  User,
  Bot,
  ChevronRight,
  Globe,
  Loader2,
  Check
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Message {
  role: 'assistant' | 'user';
  content: string;
}

const CLINICS = {
  prime: {
    name: "Prime Smile Dental",
    dentist: "Dr. Shideh Khalilakbar",
    hours: "Mon-Thu until 7pm, Sat 10-4",
    specialty: "Modern Tech & CDCP Accepted",
    promo: "Dental Implants from $499/mo",
    address: "15483 Yonge St, Unit 7"
  },
  dana: {
    name: "Dana Dental Aurora",
    dentist: "Dr. Many",
    hours: "Mon-Sat until 8pm, Sun by appt",
    specialty: "Extended Hours & New Office",
    promo: "Flexible Payment Plans available",
    address: "15277 Yonge St, Suite 1 & 2"
  },
  orchard: {
    name: "Orchard Heights Dental",
    dentist: "Dr. Katz",
    hours: "Tue/Thu until 7pm, Fri until 4pm",
    specialty: "Award Winning & In-house Specialists",
    promo: "2022 Readers Choice Winner",
    address: "2 Orchard Heights Blvd, Unit 45"
  }
};

function App() {
  // URL-based modes:
  //   ?clinic=prime  → hardcoded Aurora demo (personalized)
  //   ?demo=slug     → pre-crawled lead demo (personalized, dynamic KB)
  //   (none)         → main landing page with selector + Try Your Website
  const params = new URLSearchParams(window.location.search);
  const urlClinic = params.get('clinic') as keyof typeof CLINICS | null;
  const urlDemo = params.get('demo');

  const [activeClinic, setActiveClinic] = useState<keyof typeof CLINICS>(urlClinic && CLINICS[urlClinic] ? urlClinic : 'prime');
  const clinic = CLINICS[activeClinic];

  // Dynamic demo state (loaded from /api/demo)
  const [demoData, setDemoData] = useState<{ name: string; phone: string; knowledgeBase: string } | null>(null);
  const [demoLoading, setDemoLoading] = useState(!!urlDemo);

  // Personalized mode = either hardcoded clinic OR dynamic demo
  const isLocked = (urlClinic && CLINICS[urlClinic]) || demoData;
  const displayName = demoData ? demoData.name : clinic.name;

  // Load dynamic demo KB on mount
  useEffect(() => {
    if (!urlDemo) return;
    setDemoLoading(true);
    fetch(`/api/demo?slug=${encodeURIComponent(urlDemo)}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data && data.knowledgeBase) {
          setDemoData(data);
          setMessages([{
            role: 'assistant',
            content: `Hi! I'm the AI assistant for ${data.name}. I can help with booking, services, hours, insurance, and more. How can I help you today?`
          }]);
        }
        setDemoLoading(false);
      })
      .catch(() => setDemoLoading(false));
  }, [urlDemo]);

  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: `Hi there! I'm the AI assistant for ${clinic.name} here in Aurora. How can I help you today?`
    }
  ]);

  // Reset chat when switching clinics (only in non-demo mode)
  useEffect(() => {
    if (demoData) return; // Don't reset if in demo mode
    setMessages([
      {
        role: 'assistant',
        content: `Hi! I'm the AI assistant for ${clinic.name}. I can help you with booking, info about ${clinic.dentist}, or our ${clinic.specialty}. What's on your mind?`
      }
    ]);
  }, [activeClinic]);

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Crawl state
  const [crawlUrl, setCrawlUrl] = useState('');
  const [crawlStatus, setCrawlStatus] = useState<'idle' | 'crawling' | 'done' | 'error'>('idle');
  const [crawlResult, setCrawlResult] = useState<{
    businessName: string;
    phone: string;
    knowledgeBase: string;
    pagesScanned: number;
  } | null>(null);
  const [crawlError, setCrawlError] = useState('');

  const handleCrawl = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!crawlUrl.trim()) return;
    setCrawlStatus('crawling');
    setCrawlError('');
    setCrawlResult(null);
    try {
      const res = await fetch('/api/crawl', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: crawlUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Crawl failed');
      setCrawlResult(data);
      setCrawlStatus('done');
      // Switch chat to use crawled KB
      setMessages([
        {
          role: 'assistant',
          content: `Hi! I'm the AI assistant for ${data.businessName}. I just learned everything about your business from your website. Try asking me anything your customers would ask!`,
        },
      ]);
    } catch (err) {
      setCrawlError(err instanceof Error ? err.message : 'Crawl failed');
      setCrawlStatus('error');
    }
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isTyping) return;

    const userMsg: Message = { role: 'user', content: input };
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInput('');
    setIsTyping(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          demoData
            ? {
                knowledgeBase: demoData.knowledgeBase,
                businessName: demoData.name,
                phone: demoData.phone,
                messages: updatedMessages.map(m => ({ role: m.role, content: m.content })),
              }
            : crawlResult
            ? {
                knowledgeBase: crawlResult.knowledgeBase,
                businessName: crawlResult.businessName,
                phone: crawlResult.phone,
                messages: updatedMessages.map(m => ({ role: m.role, content: m.content })),
              }
            : {
                clinic: activeClinic,
                messages: updatedMessages.map(m => ({ role: m.role, content: m.content })),
              }
        ),
      });

      if (!res.ok) {
        throw new Error(`API error: ${res.status}`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('No response stream');

      const decoder = new TextDecoder();
      let assistantText = '';
      setMessages(prev => [...prev, { role: 'assistant', content: '' }]);
      setIsTyping(false);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6);
          if (data === '[DONE]') break;

          try {
            const { text } = JSON.parse(data);
            assistantText += text;
            setMessages(prev => {
              const copy = [...prev];
              copy[copy.length - 1] = { role: 'assistant', content: assistantText };
              return copy;
            });
          } catch {
            // skip malformed chunks
          }
        }
      }
    } catch (err) {
      console.error('Chat error:', err);
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: `I'm having trouble connecting right now. Please call us directly at ${clinic.address} and we'll be happy to help!`,
        },
      ]);
      setIsTyping(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 font-sans selection:bg-blue-100">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 p-1.5 rounded-lg text-white">
              <ShieldCheck size={24} />
            </div>
            <span className="font-bold text-xl tracking-tight">Aurora Dental AI</span>
          </div>
          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-blue-600 transition-colors">How it works</a>
            <a href="#pricing" className="hover:text-blue-600 transition-colors">Pricing</a>
            <button className="bg-blue-600 text-white px-4 py-2 rounded-full hover:bg-blue-700 transition-all shadow-sm">
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-20">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          
          {/* Left Side: Pitch */}
          <div className="space-y-8 animate-in fade-in slide-in-from-left-4 duration-700">
            {!isLocked && (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-xs font-bold uppercase tracking-wider">
                <MapPin size={12} /> Local Exclusive: Aurora, ON
              </div>
            )}
            {isLocked && (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-green-50 border border-green-100 text-green-700 text-xs font-bold uppercase tracking-wider">
                <Check size={12} /> Live Demo for {displayName}
              </div>
            )}
            
            <h1 className="text-4xl lg:text-6xl font-extrabold tracking-tight text-slate-900 leading-[1.1]">
              {isLocked ? (
                <>AI Assistant for <span className="text-blue-600">{displayName}.</span></>
              ) : (
                <>The AI Front Desk for <span className="text-blue-600">Aurora Dentists.</span></>
              )}
            </h1>

            <p className="text-lg lg:text-xl text-slate-600 leading-relaxed max-w-xl">
              {isLocked
                ? `Your 24/7 patient coordinator. Try asking about hours, services, insurance, or booking an appointment.`
                : `Turn your website into a 24/7 patient coordinator. Triage emergencies, answer insurance questions, and book appointments while you sleep.`
              }
            </p>

            {/* Demo Selector — only show when NOT locked to a specific clinic */}
            {!isLocked && (
              <div className="p-4 bg-white rounded-2xl border border-blue-100 shadow-sm space-y-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-blue-600">Select Demo Profile:</p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(CLINICS).map(([key, c]) => (
                    <button
                      key={key}
                      onClick={() => setActiveClinic(key as any)}
                      className={cn(
                        "px-4 py-2 rounded-xl text-xs font-bold transition-all border-2",
                        activeClinic === key
                          ? "bg-blue-600 border-blue-600 text-white shadow-md scale-105"
                          : "bg-white border-slate-100 text-slate-600 hover:border-blue-200"
                      )}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!isLocked && (
              <div className="grid sm:grid-cols-2 gap-4 pt-4">
                {[
                  { icon: MessageSquare, title: "24/7 AI Triage", desc: "No patient waits for 2 AM answers." },
                  { icon: Calendar, title: "Smart Booking", desc: "Syncs with your dental software." },
                  { icon: TrendingUp, title: "Auto-Blogger", desc: "Weekly dental SEO tips for Aurora." },
                  { icon: ShieldCheck, title: "HIPAA/PIPEDA Ready", desc: "Secure patient data handling." }
                ].map((item, i) => (
                  <div key={i} className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm hover:border-blue-200 transition-colors group">
                    <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
                      <item.icon size={20} />
                    </div>
                    <h3 className="font-bold mt-3 text-slate-900">{item.title}</h3>
                    <p className="text-xs text-slate-500 mt-1">{item.desc}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Side: Demo App */}
          <div className="relative animate-in fade-in slide-in-from-right-4 duration-700 delay-200">
            <div className="absolute -inset-4 bg-blue-100 rounded-[2.5rem] blur-2xl opacity-50 -z-10" />
            
            <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col h-[600px]">
              {/* Demo Header */}
              <div className="bg-white border-b px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-600 to-blue-400 flex items-center justify-center text-white shadow-md">
                      <Bot size={20} />
                    </div>
                    <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full" />
                  </div>
                  <div>
                    <h2 className="font-bold text-slate-900 leading-none">Aurora Dental AI</h2>
                    <p className="text-[10px] text-slate-500 mt-1 uppercase font-bold tracking-widest flex items-center gap-1">
                       Active Now
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="w-2 h-2 rounded-full bg-slate-200" />
                  <div className="w-2 h-2 rounded-full bg-slate-200" />
                  <div className="w-2 h-2 rounded-full bg-slate-200" />
                </div>
              </div>

              {/* Chat Area */}
              <div 
                ref={scrollRef}
                className="flex-1 overflow-y-auto p-6 space-y-4 scroll-smooth"
              >
                {messages.map((msg, i) => (
                  <div key={i} className={cn("flex items-end gap-2", msg.role === 'user' ? "flex-row-reverse" : "flex-row")}>
                    <div className={cn(
                      "w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-[10px] font-bold",
                      msg.role === 'user' ? "bg-slate-200 text-slate-600" : "bg-blue-100 text-blue-600"
                    )}>
                      {msg.role === 'user' ? <User size={12} /> : <Bot size={12} />}
                    </div>
                    <div className={cn(
                      "max-w-[85%] p-4 rounded-2xl text-sm leading-relaxed shadow-sm",
                      msg.role === 'user' 
                        ? "bg-blue-600 text-white rounded-br-none" 
                        : "bg-slate-50 text-slate-700 border border-slate-100 rounded-bl-none"
                    )}>
                      {msg.content}
                    </div>
                  </div>
                ))}
                {isTyping && (
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 flex-shrink-0">
                      <Bot size={12} />
                    </div>
                    <div className="bg-slate-50 border border-slate-100 px-4 py-2 rounded-2xl rounded-bl-none">
                      <div className="flex gap-1">
                        <div className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce" />
                        <div className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce delay-100" />
                        <div className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce delay-200" />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Chat Input */}
              <div className="p-4 bg-slate-50 border-t">
                <form 
                  onSubmit={handleSend}
                  className="relative group"
                >
                  <input 
                    type="text"
                    placeholder="Ask about pricing or booking..." 
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-2xl pl-4 pr-12 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-inner group-hover:border-slate-300"
                  />
                  <button 
                    type="submit"
                    className="absolute right-2 top-1.5 bottom-1.5 w-10 bg-blue-600 text-white rounded-xl flex items-center justify-center hover:bg-blue-700 transition-colors shadow-md active:scale-95 transform"
                  >
                    <Send size={16} />
                  </button>
                </form>
                <p className="text-[10px] text-center text-slate-400 mt-3 font-medium uppercase tracking-tighter">
                  Powered by Local Automation Partners • Aurora, ON
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Below sections only on the main landing page, not on personalized clinic demos */}
      {!isLocked && (<>
      <section id="features" className="py-20 border-t border-slate-100 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">Trusted by Local Practices</h2>
            <p className="text-slate-500 mt-4 max-w-2xl mx-auto">See how AI is helping dental teams in York Region save time and book more patients.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { 
                quote: "The AI triage has been a game changer for our weekend emergencies. We never miss a high-priority patient now.",
                author: "Dr. Sarah T.",
                clinic: "Newmarket Family Dental"
              },
              { 
                quote: "I was skeptical about a 'chatbot', but this feels like a real member of our front desk. The Aurora-specific logic is impressive.",
                author: "Office Manager",
                clinic: "Aurora Heights Dental"
              },
              { 
                quote: "Our blog finally has content that patients actually read. The automated SEO tips have doubled our local search traffic.",
                author: "Dr. Michael L.",
                clinic: "Yonge St. Dental Partners"
              }
            ].map((t, i) => (
              <div key={i} className="p-8 bg-white rounded-3xl border border-slate-100 shadow-sm relative italic text-slate-600 leading-relaxed">
                <div className="absolute -top-4 left-8 text-6xl text-blue-100 font-serif">"</div>
                <p className="relative z-10">{t.quote}</p>
                <div className="mt-6 not-italic">
                  <p className="font-bold text-slate-900 text-sm">{t.author}</p>
                  <p className="text-xs text-blue-600 font-medium">{t.clinic}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION: TRY YOUR WEBSITE */}
      <section id="try" className="py-20 border-t border-slate-100 bg-gradient-to-b from-blue-50 to-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">Try It With Your Website</h2>
          <p className="text-slate-500 mt-4">Paste your URL below. We'll scan your site and build a custom AI assistant in under 60 seconds.</p>

          <form onSubmit={handleCrawl} className="mt-8 flex gap-3 max-w-xl mx-auto">
            <div className="flex-1 relative">
              <Globe size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="yourwebsite.com"
                value={crawlUrl}
                onChange={(e) => setCrawlUrl(e.target.value)}
                disabled={crawlStatus === 'crawling'}
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:opacity-50"
              />
            </div>
            <button
              type="submit"
              disabled={crawlStatus === 'crawling' || !crawlUrl.trim()}
              className="px-6 py-3 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {crawlStatus === 'crawling' ? (
                <><Loader2 size={16} className="animate-spin" /> Scanning...</>
              ) : crawlStatus === 'done' ? (
                <><Check size={16} /> Done!</>
              ) : (
                <>Scan My Site</>
              )}
            </button>
          </form>

          {crawlStatus === 'error' && (
            <p className="mt-4 text-sm text-red-600">{crawlError}</p>
          )}

          {crawlResult && (
            <div className="mt-8 text-left bg-white rounded-2xl border border-green-200 p-6 shadow-sm">
              <div className="flex items-center gap-2 text-green-700 font-bold text-sm mb-3">
                <Check size={16} /> Knowledge base built for {crawlResult.businessName}
              </div>
              <div className="grid sm:grid-cols-2 gap-4 text-sm text-slate-600">
                <div><span className="font-medium text-slate-900">Pages scanned:</span> {crawlResult.pagesScanned}</div>
                <div><span className="font-medium text-slate-900">Phone:</span> {crawlResult.phone || 'Not found'}</div>
              </div>
              <p className="mt-4 text-sm text-blue-600 font-medium">
                Scroll up to the chat demo to try your custom bot!
              </p>
            </div>
          )}
        </div>
      </section>

      {/* SECTION: PRICING */}
      <section id="pricing" className="py-20 border-t border-slate-100 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">Simple, Local Pricing</h2>
            <p className="text-slate-500 mt-4">Built for independent Aurora practices. No long-term contracts.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {/* Starter */}
            <div className="p-8 bg-white rounded-3xl border border-slate-200 flex flex-col hover:border-blue-200 transition-all">
              <h3 className="font-bold text-lg text-slate-900">Starter</h3>
              <p className="text-3xl font-black mt-4">$99<span className="text-sm font-medium text-slate-400">/mo</span></p>
              <ul className="mt-8 space-y-4 flex-1 text-sm text-slate-600">
                <li className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-blue-600" /> 24/7 AI Lead Capture</li>
                <li className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-blue-600" /> FAQ Handling</li>
                <li className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-blue-600" /> Instant Email Alerts</li>
              </ul>
              <button className="mt-8 w-full py-3 rounded-xl border-2 border-slate-100 font-bold text-slate-600 hover:bg-slate-50 transition-colors">Choose Starter</button>
            </div>
            {/* Professional */}
            <div className="p-8 bg-blue-600 rounded-3xl border-2 border-blue-600 flex flex-col shadow-xl md:scale-105 relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-blue-500 text-white text-[10px] font-black px-4 py-1 uppercase tracking-widest rotate-45 translate-x-4 translate-y-2">Best Value</div>
              <h3 className="font-bold text-lg text-white">Professional</h3>
              <p className="text-3xl font-black mt-4 text-white">$249<span className="text-sm font-medium opacity-60">/mo</span></p>
              <ul className="mt-8 space-y-4 flex-1 text-sm text-white/90">
                <li className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-white" /> **Everything in Starter**</li>
                <li className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-white" /> 2 AI Blog Posts / mo</li>
                <li className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-white" /> Monthly "Win" Reports</li>
                <li className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-white" /> Basic SEO Monitoring</li>
              </ul>
              <button className="mt-8 w-full py-3 rounded-xl bg-white font-bold text-blue-600 hover:bg-blue-50 transition-colors">Get Professional</button>
            </div>
            {/* Custom */}
            <div className="p-8 bg-white rounded-3xl border border-slate-200 flex flex-col hover:border-blue-200 transition-all">
              <h3 className="font-bold text-lg text-slate-900">Elite</h3>
              <p className="text-3xl font-black mt-4">$499<span className="text-sm font-medium text-slate-400">/mo</span></p>
              <ul className="mt-8 space-y-4 flex-1 text-sm text-slate-600">
                <li className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-blue-600" /> **Everything in Professional**</li>
                <li className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-blue-600" /> 4 AI Blog Posts / mo</li>
                <li className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-blue-600" /> Booking Software Sync</li>
                <li className="flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-blue-600" /> Priority Support</li>
              </ul>
              <button className="mt-8 w-full py-3 rounded-xl border-2 border-slate-100 font-bold text-slate-600 hover:bg-slate-50 transition-colors">Choose Elite</button>
            </div>
          </div>
        </div>
      </section>
      </>)}

      {/* Footer */}
      <footer className="bg-white border-t py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2 grayscale opacity-50 hover:grayscale-0 hover:opacity-100 transition-all duration-500">
            <div className="bg-slate-900 p-1.5 rounded-lg text-white">
              <ShieldCheck size={20} />
            </div>
            <span className="font-bold text-lg">Aurora Dental AI</span>
          </div>
          <div className="flex items-center gap-8 text-xs font-bold text-slate-400 uppercase tracking-widest">
            <span>Aurora</span>
            <span>Newmarket</span>
            <span>Richmond Hill</span>
          </div>
          <p className="text-sm text-slate-500">
            &copy; {new Date().getFullYear()} Local Automation Partners.
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;
