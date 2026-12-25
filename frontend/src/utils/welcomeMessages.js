const TIME_GREETINGS = {
  morning: [
    "Good morning",
    "Ready for a sharp start",
    "Fresh morning, fresh ideas",
  ],
  afternoon: [
    "Good afternoon",
    "What shall we build today",
    "Keep the momentum going",
  ],
  evening: [
    "Good evening",
    "Winding down or diving deep",
    "Evening inspiration awaits",
  ],
  night: [
    "Working late",
    "Night owl mode active",
    "Let's solve this tonight",
  ],
};

const SUBTITLES = [
  "Ask anything, analyze PDFs or images, or generate polished reports in seconds.",
  "Switch effortlessly between Google Gemini and ultra-fast Groq models.",
  "Upload documents, capture photos on mobile, or dictate ideas with your voice.",
  "Turn rough notes into downloadable PDF, Word documents, or AI-generated imagery.",
];

export const QUICK_PROMPTS = [
  {
    title: "Explain a concept",
    prompt: "Explain how transformer attention works in simple terms with a clean analogy.",
    category: "learn",
  },
  {
    title: "Write clean code",
    prompt: "Write a production-ready FastAPI rate-limiting middleware with clear comments.",
    category: "code",
  },
  {
    title: "Summarize notes",
    prompt: "Help me structure an executive project summary with milestones, risks, and next steps.",
    category: "write",
  },
  {
    title: "Brainstorm ideas",
    prompt: "Give me 5 innovative SaaS project ideas combining AI and real-time collaboration.",
    category: "create",
  },
];

function getTimeBucket() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 22) return "evening";
  return "night";
}

export function getDynamicWelcome(displayName = null, seed = 0) {
  const bucket = getTimeBucket();
  const options = TIME_GREETINGS[bucket];
  const base = options[Math.abs(seed) % options.length];
  const firstName = displayName ? displayName.trim().split(" ")[0] : null;
  const heading = firstName && firstName !== "Guest" ? `${base}, ${firstName}` : `${base}`;
  const subline = SUBTITLES[Math.abs(seed) % SUBTITLES.length];
  return { heading, subline };
}
