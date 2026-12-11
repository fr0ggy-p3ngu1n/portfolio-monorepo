import { z } from 'zod';

// The homepage "Now" card, edited from the admin dashboard and stored as one
// JSON value (Setting key "now"). Each line reads: label / before + link + after.
const httpUrl = z.string().url().refine((v) => /^https?:\/\//i.test(v), 'Must be an http(s) URL');

export const NowItemSchema = z.object({
  label: z.string().trim().min(1, 'Label is required').max(24),
  before: z.string().max(120).optional(),
  link: z.object({
    href: httpUrl,
    text: z.string().trim().min(1, 'Link text is required').max(60),
  }),
  after: z.string().max(200).optional(),
});

export const UpdateNowSchema = z.object({
  items: z.array(NowItemSchema).min(1, 'Add at least one line').max(6),
});

export type NowItem = z.infer<typeof NowItemSchema>;
// updatedAt is set by the API on save; the card shows its month ("Updated Dec 2026")
export type NowData = { items: NowItem[]; updatedAt: string };
