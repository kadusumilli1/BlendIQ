import type { VoiceProfile } from "./types";

export const PRESETS: Record<string, VoiceProfile> = {
  "Warm neighborhood": {
    tone_words: ["warm", "neighborly", "unhurried"],
    sample: "Pull up a chair. We probably already know your order.",
    never_say: ["artisanal", "best in town", "passionate"],
    must_mention: [],
  },
  "Bold and nerdy": {
    tone_words: ["bold", "nerdy", "precise"],
    sample: "We dial in every grinder at 6 a.m. with a refractometer. Yes, really.",
    never_say: ["cozy", "vibes", "passionate"],
    must_mention: [],
  },
};
