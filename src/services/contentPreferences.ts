export interface ContentPreferences {
  topics?: unknown;
  interests?: unknown;
}
const signals: Record<string, { categories?: string[]; words: string[] }> = {
  Environment: {
    categories: ["waste", "fallen-trees", "water-leakage"],
    words: ["environment", "cleanup", "recycling", "garden", "nature"],
  },
  Education: {
    words: ["education", "school", "learning", "tutor", "library", "workshop"],
  },
  Health: {
    categories: ["blood-requests"],
    words: ["health", "medical", "hospital", "blood", "wellbeing"],
  },
  Infrastructure: {
    categories: ["roads", "street-lights", "water-leakage"],
    words: ["infrastructure", "pothole", "public transport", "water supply"],
  },
  Safety: {
    categories: [
      "electric-hazards",
      "missing-persons",
      "illegal-parking",
      "fallen-trees",
    ],
    words: ["safety", "hazard", "unsafe", "emergency"],
  },
  Community: {
    words: ["community", "neighbour", "neighbor", "together", "local event"],
  },
  Technology: {
    words: ["technology", "coding", "digital", "internet", "computer"],
  },
  Culture: { words: ["culture", "festival", "music", "art", "heritage"] },
  Volunteering: {
    words: ["volunteer", "cleanup", "lend a hand", "looking for help"],
  },
  "Community Building": {
    words: ["community", "neighbour", "neighbor", "together"],
  },
  "Emergency Response": {
    categories: ["electric-hazards", "missing-persons", "blood-requests"],
    words: ["urgent", "emergency", "rescue"],
  },
  Mentorship: { words: ["mentor", "tutor", "learning", "guidance"] },
  Fundraising: { words: ["fundrais", "donation", "donate", "charity"] },
  Advocacy: { words: ["advocacy", "petition", "awareness", "campaign"] },
};

/** A bounded preference signal; urgency, proximity and diversity retain their weights. */
export function preferenceAffinity(
  post: { category?: string; caption?: string; hashtags?: string[] },
  preferences?: ContentPreferences,
) {
  const labels = [preferences?.topics, preferences?.interests].flatMap(
    (value) =>
      Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string")
        : [],
  );
  const text =
    `${post.caption || ""} ${(post.hashtags || []).join(" ")}`.toLowerCase();
  let score = 0;
  for (const label of new Set(labels)) {
    const signal = signals[label];
    if (!signal) continue;
    if (post.category && signal.categories?.includes(post.category))
      score = Math.max(score, 0.8);
    if (signal.words.some((word) => text.includes(word)))
      score = Math.max(score, 0.65);
  }
  return score;
}
