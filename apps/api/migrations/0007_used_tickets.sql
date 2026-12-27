-- Ring Runner run tickets that have already been used to submit a score, so
-- one ticket can't post a score again and again. Rows older than a ticket's
-- 2-hour lifetime are pruned on the next submission.
CREATE TABLE IF NOT EXISTS "UsedTicket" (
    "ticket" TEXT NOT NULL PRIMARY KEY,
    "usedAt" INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS "UsedTicket_usedAt_idx" ON "UsedTicket"("usedAt");
