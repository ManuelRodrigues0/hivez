import type { ThemeId } from "./themes";

export const THEME_SIGNATURES: Record<
  ThemeId,
  { name: string; description: string }
> = {
  hivez: {
    name: "Good goes around",
    description:
      "A golden spark traces a little flight loop, then three pollen dots drift away. A light touch for the small things that make a difference.",
  },
  "spider-man": {
    name: "The neighbourhood web",
    description:
      "Silver strands weave a proper curved web, with anchored spokes and a swinging loader. Comic-frame details carry through your space.",
  },
  "hello-kitty": {
    name: "Tied with kindness",
    description:
      "Ribbon-shaped details, little floating hearts, and a soft stationery finish make every interaction a little sweeter.",
  },
  batman: {
    name: "A whisper over Gotham",
    description:
      "A quick wingbeat and fine echoes answer your taps. The city signal still welcomes you on arrival and lights the moments while you wait.",
  },
  kuromi: {
    name: "A little lunar mischief",
    description:
      "Stars wink around your actions, a moon charm tilts, and playful scalloped details meet midnight plum.",
  },
  matrix: {
    name: "Follow the code",
    description:
      "Short code cascades answer your clicks. Terminal-style navigation and a quick scan mark each new destination.",
  },
  minecraft: {
    name: "A world in the making",
    description:
      "A grass block settles into place, a diamond glints, and a few pixel sparks drift away. A small Overworld moment for every little thing you build.",
  },
  aurora: {
    name: "Under the northern lights",
    description:
      "Layered curtains of mint and violet drift above a quiet horizon. Soft light answers your actions and colours the moments in between.",
  },
  matcha: {
    name: "A moment to grow",
    description:
      "Small leaves unfold around your clicks. Botanical focus details and a slower, softer lift make room to breathe.",
  },
  ocean: {
    name: "The ripple effect",
    description:
      "Every action sends out a small ripple. Wave-shaped navigation details and a passing tide keep things flowing.",
  },
  terracotta: {
    name: "A little golden hour",
    description:
      "A warm sunburst meets each action. Horizon lines and pressed-clay controls bring a little afternoon warmth.",
  },
  lavender: {
    name: "Small things bloom",
    description:
      "A tiny geometric flower opens around your clicks, with petal-shaped accents and a soft bloom on arrival.",
  },
  espresso: {
    name: "Your daily ritual",
    description:
      "Fine curls of steam rise from your actions. Coffee-ring details and a warm letterpress finish invite you to stay.",
  },
};
