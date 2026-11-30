export const TRACKED_CATEGORIES = [
  "cs.AI",
  "cs.LG",
  "cs.CL",
  "cs.CV",
  "cs.RO",
  "stat.ML",
] as const;

export type CategoryInfo = {
  id: string;
  plain: string;
  blurb: string;
};

export const CATEGORIES: CategoryInfo[] = [
  { id: "cs.AI", plain: "General AI", blurb: "Broad artificial intelligence papers." },
  { id: "cs.LG", plain: "Machine learning", blurb: "How models are trained and designed." },
  { id: "cs.CL", plain: "Language", blurb: "Text, speech, and language models." },
  { id: "cs.CV", plain: "Vision", blurb: "Images, video, and visual models." },
  { id: "cs.RO", plain: "Robotics", blurb: "Machines that sense and move." },
  { id: "stat.ML", plain: "Statistics of learning", blurb: "Theory and statistical machine learning." },
  { id: "cs.CY", plain: "Computers and society", blurb: "Policy, people, and social effects." },
];

export function categoryPlain(id: string): string {
  return CATEGORIES.find((category) => category.id === id)?.plain ?? id;
}

export type Interest = {
  id: string;
  label: string;
  detail: string;
  categories: string[];
  keywords: string[];
};

export const INTERESTS: Interest[] = [
  {
    id: "learn",
    label: "How machines learn",
    detail: "Training methods and the ideas underneath them.",
    categories: ["cs.LG", "stat.ML"],
    keywords: [],
  },
  {
    id: "designs",
    label: "New model designs",
    detail: "Architectures: the shape of a model.",
    categories: ["cs.LG", "cs.AI", "cs.CL"],
    keywords: ["architecture", "transformer", "mixture of experts", "attention"],
  },
  {
    id: "language",
    label: "Chatbots and language",
    detail: "Models that read and write text.",
    categories: ["cs.CL"],
    keywords: [],
  },
  {
    id: "senses",
    label: "Images, video, and sound",
    detail: "Vision, audio, and models that use more than one sense.",
    categories: ["cs.CV"],
    keywords: [],
  },
  {
    id: "making",
    label: "Making images and media",
    detail: "Generative models that produce pictures, video, or audio.",
    categories: ["cs.CV", "cs.LG", "cs.CL", "cs.AI"],
    keywords: ["diffusion", "generative", "text-to-image", "text-to-video"],
  },
  {
    id: "agents",
    label: "AI that takes actions",
    detail: "Agents, tools, planning, and reinforcement learning.",
    categories: ["cs.AI", "cs.LG", "cs.CL", "cs.RO"],
    keywords: ["agent", "reinforcement", "planning", "tool use"],
  },
  {
    id: "safety",
    label: "Safety and understanding",
    detail: "Alignment, security, and work that tries to explain models.",
    categories: ["cs.AI", "cs.LG", "cs.CL", "stat.ML"],
    keywords: ["safety", "alignment", "interpretability", "robust", "privacy"],
  },
  {
    id: "robots",
    label: "Robots",
    detail: "Machines that move and act in the physical world.",
    categories: ["cs.RO"],
    keywords: [],
  },
  {
    id: "cheaper",
    label: "Faster and cheaper AI",
    detail: "Efficiency, inference, quantization, and systems.",
    categories: ["cs.LG", "cs.AI", "cs.CL", "cs.CV"],
    keywords: ["efficient", "quantiz", "inference", "compiler", "hardware", "memory"],
  },
  {
    id: "tests",
    label: "Tests and scoreboards",
    detail: "Benchmarks and papers about how results are measured.",
    categories: ["cs.LG", "cs.CL", "cs.AI", "cs.CV", "stat.ML"],
    keywords: ["benchmark", "evaluation", "leaderboard", "contamination"],
  },
  {
    id: "emerging",
    label: "What is just starting",
    detail: "Phrases that mark newer lines of work.",
    categories: ["cs.AI", "cs.LG", "cs.CL", "cs.CV", "cs.RO"],
    keywords: ["world model", "test-time", "continual", "foundation model"],
  },
  {
    id: "world",
    label: "Rules and real-world effects",
    detail: "Policy, society, and papers about how AI meets people.",
    categories: ["cs.CY", "cs.AI"],
    keywords: ["policy", "governance", "regulat", "societ", "labor", "copyright"],
  },
];

export const LAB_PRESETS = [
  "Google DeepMind",
  "OpenAI",
  "Anthropic",
  "Stanford University",
  "Massachusetts Institute of Technology",
  "Carnegie Mellon University",
  "University of California, Berkeley",
  "Tsinghua University",
  "Allen Institute for AI",
];

export function interestById(id: string): Interest | undefined {
  return INTERESTS.find((interest) => interest.id === id);
}

export function paperMatchesInterest(
  paper: { title: string; abstract: string; categories: string[]; primaryCategory: string },
  interest: Interest,
): boolean {
  const categories = new Set([paper.primaryCategory, ...paper.categories]);
  const categoryOk = interest.categories.some((category) => categories.has(category));
  if (!categoryOk) return false;
  if (interest.keywords.length === 0) return true;
  const blob = `${paper.title} ${paper.abstract}`.toLowerCase();
  return interest.keywords.some((keyword) => blob.includes(keyword));
}

export function paperMatchesInterests(
  paper: { title: string; abstract: string; categories: string[]; primaryCategory: string },
  interestIds: string[],
): boolean {
  if (interestIds.length === 0) return true;
  return interestIds.some((id) => {
    const interest = interestById(id);
    return interest ? paperMatchesInterest(paper, interest) : false;
  });
}
