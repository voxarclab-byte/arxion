export type GlossaryEntry = {
  id: string;
  term: string;
  plain: string;
};

export const GLOSSARY: GlossaryEntry[] = [
  { id: "abstract", term: "abstract", plain: "The short summary the authors wrote. It is not the whole paper." },
  { id: "ablation", term: "ablation", plain: "A check that removes one piece of a method to see whether that piece mattered." },
  { id: "agent", term: "agent", plain: "Software that can take a series of actions, often by using tools, not only by answering one question." },
  { id: "alignment", term: "alignment", plain: "Work on making a model’s behavior match what people intended." },
  { id: "arxiv", term: "arXiv", plain: "A public site where researchers post papers, often before a journal has reviewed them." },
  { id: "attention", term: "attention", plain: "A mechanism that lets a model weigh some parts of the input more than others." },
  { id: "baseline", term: "baseline", plain: "A simpler method used as a comparison. A gain only means something next to a fair baseline." },
  { id: "benchmark", term: "benchmark", plain: "A shared test used to compare models. A high score is not the same as being useful in the world." },
  { id: "contamination", term: "contamination", plain: "When a test’s answers were already in the model’s training data, so the score can look better than it is." },
  { id: "context-window", term: "context window", plain: "How much text a model can consider at once." },
  { id: "diffusion", term: "diffusion", plain: "A way of generating images or other media by learning to undo noise step by step." },
  { id: "embedding", term: "embedding", plain: "A list of numbers that stands in for a word, image, or other item so a model can compare them." },
  { id: "fine-tuning", term: "fine-tuning", plain: "Extra training on a model that was already trained, to steer it toward a narrower job." },
  { id: "foundation-model", term: "foundation model", plain: "A large model trained on broad data and then reused for many tasks." },
  { id: "generalization", term: "generalization", plain: "Whether a model works on examples it did not train on." },
  { id: "gpu", term: "GPU", plain: "A chip that is good at the many small calculations used to train and run models." },
  { id: "hallucination", term: "hallucination", plain: "When a model states something that is not supported. Fluent wording does not make it true." },
  { id: "inference", term: "inference", plain: "Running a trained model to get an output. This is different from training it." },
  { id: "interpretability", term: "interpretability", plain: "Research that tries to explain why a model produced an output, not only what the output was." },
  { id: "llm", term: "LLM", plain: "A large language model: a model trained to continue or respond to text." },
  { id: "mechanistic-interpretability", term: "mechanistic interpretability", plain: "A branch of interpretability that tries to find the internal parts of a model that implement a behavior." },
  { id: "mixture-of-experts", term: "mixture of experts", plain: "A model split into pieces, where only some pieces run for each input." },
  { id: "multimodal", term: "multimodal", plain: "A model that handles more than one kind of input, such as text and images." },
  { id: "overfitting", term: "overfitting", plain: "When a model memorizes its training examples and does worse on new ones." },
  { id: "parameter", term: "parameter", plain: "A number inside a model that training adjusts. More parameters is not automatically better." },
  { id: "preprint", term: "preprint", plain: "A public paper that has not necessarily been reviewed by a journal yet. arXiv papers are preprints." },
  { id: "pretraining", term: "pretraining", plain: "The first, broad stage of training, before any narrower fine-tuning." },
  { id: "prompt", term: "prompt", plain: "The text or other input you give a model." },
  { id: "quantization", term: "quantization", plain: "Storing a model’s numbers with less precision so it uses less memory and can run faster." },
  { id: "reinforcement-learning", term: "reinforcement learning", plain: "Training by rewarding or penalizing actions, instead of only showing correct examples." },
  { id: "rlhf", term: "RLHF", plain: "Reinforcement learning from human feedback: people rank model answers, and training uses those rankings." },
  { id: "scaling", term: "scaling", plain: "How results change when you use more data, more compute, or a bigger model." },
  { id: "sota", term: "state of the art", plain: "A claim of the best reported result on some test. It depends on the test and the comparison." },
  { id: "token", term: "token", plain: "A chunk of text a language model reads, often a word or part of a word." },
  { id: "transformer", term: "transformer", plain: "A widely used model design built around attention." },
  { id: "weights", term: "weights", plain: "The stored numbers that make up a trained model." },
  { id: "world-model", term: "world model", plain: "A model meant to predict how a situation changes, not only to label or describe it." },
  { id: "zero-shot", term: "zero-shot", plain: "Asking a model to do a task without showing it examples of that task first." },
];

const SORTED = [...GLOSSARY].sort((a, b) => b.term.length - a.term.length);

export type TextPart =
  | { type: "text"; value: string }
  | { type: "term"; value: string; entry: GlossaryEntry };

export function splitGlossary(text: string): TextPart[] {
  const pattern = new RegExp(
    `\\b(${SORTED.map((entry) => entry.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`,
    "gi",
  );
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) parts.push({ type: "text", value: text.slice(last, index) });
    const raw = match[1];
    const entry = SORTED.find((item) => item.term.toLowerCase() === raw.toLowerCase());
    if (entry) parts.push({ type: "term", value: raw, entry });
    else parts.push({ type: "text", value: raw });
    last = index + raw.length;
  }
  if (last < text.length) parts.push({ type: "text", value: text.slice(last) });
  return parts;
}
