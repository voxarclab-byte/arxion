export type OpenProblem = {
  id: string;
  title: string;
  plain: string;
  why: string;
  query: string;
  stallNote: string;
};

export const OPEN_PROBLEMS: OpenProblem[] = [
  {
    id: "contamination",
    title: "Tests a model may already have seen",
    plain: "If a benchmark was public, a model may have memorized it. A high score is then hard to trust.",
    why: "Scoreboards steer papers, products, and funding. A leaked test inflates all three.",
    query: "benchmark contamination memorization",
    stallNote: "More papers about contamination means more attention. It does not mean tests are fixed.",
  },
  {
    id: "agents",
    title: "Agents that finish long tasks",
    plain: "Models can take a step. Finishing a long, messy task without drifting is still hard.",
    why: "Useful agents need to hold a goal, use tools, and notice their own mistakes.",
    query: "long horizon language agent",
    stallNote: "A rise in agent papers is a rise in attempts, not a solved product.",
  },
  {
    id: "interpretability",
    title: "Explaining a model’s actual behavior",
    plain: "We can describe a model’s outputs. We rarely know which internal parts caused them.",
    why: "Safety and debugging both need an explanation that can be checked, not a story.",
    query: "mechanistic interpretability",
    stallNote: "A method that explains one circuit has not explained the whole model.",
  },
  {
    id: "evaluation",
    title: "Judging open-ended answers",
    plain: "When there is no single right answer, it is easy to measure the wrong thing.",
    why: "Chat, writing, and planning are judged with proxies that can be gamed.",
    query: "llm evaluation human judgment",
    stallNote: "A new metric is a proposal until other groups use it and try to break it.",
  },
  {
    id: "robots",
    title: "Learning that survives the real world",
    plain: "A robot that works in a lab setup can fail when the room, the light, or the object changes.",
    why: "Physical systems punish shortcuts that look fine in a benchmark.",
    query: "sim-to-real robot generalization",
    stallNote: "A demo is not the same as a robot that works outside the authors’ setup.",
  },
  {
    id: "efficiency",
    title: "Strong models that cost less to run",
    plain: "The most capable models are expensive. Making them cheaper can also make them worse in quiet ways.",
    why: "Cost decides who can run a model and how often it can be checked.",
    query: "quantization inference efficiency language model",
    stallNote: "A speedup matters only next to a quality check on the same tasks.",
  },
  {
    id: "safety",
    title: "Tool-using models that stay within bounds",
    plain: "A model with tools can take actions. Stopping harmful or unwanted actions is not solved by a filter on text alone.",
    why: "The risk moves from a bad sentence to a bad action.",
    query: "tool use agent safety",
    stallNote: "A safety paper’s abstract is not evidence the defense holds up for others.",
  },
  {
    id: "reproducibility",
    title: "Results other people can rerun",
    plain: "A reported gain can depend on hidden choices, one seed, or a weak comparison.",
    why: "If another group cannot rerun the result, the field cannot tell progress from noise.",
    query: "reproducibility machine learning ablation",
    stallNote: "Calling for reproducibility and achieving it are different. Read whether code is actually linked.",
  },
];
