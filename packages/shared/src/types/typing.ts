// GET /api/typing: Matthew's public Monkeytype profile, trimmed to what the
// site shows (apps/api/src/routes/typing.ts).

export type TypingBest = {
  wpm: number;
  acc: number;
  consistency: number;
  raw: number;
  date: string; // ISO
};

export type TypingRank = { rank: number; count: number };

export type TypingStats = {
  name: string;
  profileUrl: string;
  memberSince: string | null; // ISO
  xp: number;
  streak: number;
  maxStreak: number;
  testsCompleted: number;
  testsStarted: number;
  timeTypingSeconds: number;
  // Best result per test length, e.g. best.time['60'], best.words['25']
  best: { time: Record<string, TypingBest>; words: Record<string, TypingBest> };
  // All-time English leaderboard placement, when Monkeytype has one
  rank: { time15: TypingRank | null; time60: TypingRank | null };
  // Tests per day, oldest first, ending today (UTC). Null while the profile
  // keeps activity private.
  activity: number[] | null;
  fetchedAt: string; // ISO
};
