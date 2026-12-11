-- Site settings edited from the admin dashboard (JSON values).
-- Seeded with the homepage Now card as it was in Hero.tsx.
CREATE TABLE IF NOT EXISTS "Setting" (
  "key"       TEXT     NOT NULL PRIMARY KEY,
  "value"     TEXT     NOT NULL,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO "Setting" ("key", "value", "updatedAt")
  VALUES ('now', '{"items": [{"label": "Leading", "before": "the Pro Applications team at ", "link": {"href": "https://www.ehma.ai/", "text": "EHMA.ai"}}, {"label": "Shipping", "link": {"href": "https://sproutaac.org", "text": "Sprout AAC"}, "after": ": v0.1.0 is out on macOS, and v0.2 (Open Board Format support) is in progress"}, {"label": "Just launched", "link": {"href": "https://theredactedrecords.com", "text": "Redacted Records"}, "after": ", a booking site for a Phoenix mixing engineer"}, {"label": "Polishing", "link": {"href": "https://clearpathext.com", "text": "ClearPath"}, "after": ": an accessibility pass before it goes into the browser stores"}]}', '2026-12-10T00:00:00.000Z');
