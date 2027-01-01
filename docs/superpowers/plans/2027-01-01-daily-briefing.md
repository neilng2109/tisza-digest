# Daily Briefing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Draft a daily briefing with Claude at 17:45 Budapest time, let the owner check and publish it privately, and show published briefings on the site.

**Architecture:** Pure modules in `netlify/lib/` take their storage, clock and AI client as arguments. Thin Netlify functions connect them. Briefings live in their own Blobs store, one entry per date, separate from the news digest.

**Tech Stack:** Node 22, Netlify Functions/Edge Functions/Blobs/AI Gateway, `@anthropic-ai/sdk`, `node --test`.

**Spec:** `docs/superpowers/specs/2027-01-01-daily-briefing-design.md`

## Global Constraints
- Nothing is published without the owner pressing Publish.
- Model `claude-opus-5-6`; up to five items; every item has at least one source.
- All dates and times shown or compared use `Europe/Budapest`.
- `BRIEFING_PASSWORD`: at least 16 characters, otherwise review and drafting stay closed.
- Production uses the Blobs store `briefings`; every other context uses `briefings-test`.
- Every value from Claude, a feed or the review form is escaped before display.
- Page footer text: "Drafted with AI from the linked reports and checked by an editor."

## Review Focus
1. The owner edits an item to be blank: that item is dropped, and publishing with none left is refused.
2. A redraft is requested after publishing: the published briefing is untouched.
3. Clock changes: exactly one draft a day in both summer and winter time.
4. Claude refuses, stops early or returns an unknown story number: no half-finished draft is saved.
5. Briefing storage fails: the homepage still shows the news.

## Data
`Briefing = { date: 'YYYY-MM-DD', status: 'draft'|'published'|'discarded', headline, intro, items: [{ title, text, sources: [{ name, url }] }], createdAt, publishedAt? }`

### Task 1: Dates and storage
**Files:** create `netlify/lib/dates.js`, `netlify/lib/briefings.js`; test `tests/briefings.test.js`
**Produces:** `budapestDate(Date): string`, `budapestTime(Date): 'HH:MM'`, `longDate('YYYY-MM-DD'): string`; `briefingStore(blobs)` with `get(date)`, `save(briefing)`, `listPublished()` (newest first), `latestPublished()`
- [ ] Failing tests: 23:30 UTC belongs to the next Budapest day; drafts and discarded briefings are never listed; an invalid date returns null
- [ ] Implement, run `npm test`, commit

### Task 2: Writing a draft
**Files:** create `netlify/lib/write-briefing.js`, `netlify/functions/schedule-briefing.js`, `netlify/functions/write-briefing.js`; test `tests/write-briefing.test.js`
**Produces:** `isDraftTime(Date): boolean`; `writeBriefing({ digest, store, ask, now }): Promise<Briefing|null>`; `askClaude(client): (stories) => Promise<object>`
- [ ] Failing tests: Review Focus 2, 3 and 4; only stories from the last 24 hours are sent; story numbers become real links; items without a valid source are dropped; no stories means no draft
- [ ] Implement, run `npm test`, commit

### Task 3: Review page
**Files:** create `netlify/lib/auth.js`, `netlify/lib/review-page.js`, `netlify/functions/review.js`; test `tests/review.test.js`
**Produces:** `createSession(password, now)`, `isSignedIn(request, password, now)`, `passwordMatches(given, password)`; `handleReview(request, { store, password, startDraft, now }): Promise<Response>` at `/review`
- [ ] Failing tests: Review Focus 1; signed-out requests can't read or change anything; short or missing password keeps it closed; expired and altered cookies fail; cross-site posts are refused; publish, save, discard and withdraw work; form values are escaped
- [ ] Implement, run `npm test`, commit

### Task 4: Public pages
**Files:** create `netlify/lib/briefing-page.js`, `netlify/functions/briefing.js`, `netlify/functions/sitemap.js`; modify `netlify/lib/render.js`, `netlify/edge-functions/homepage.js`, `public/index.html`, `public/privacy.html`, `public/llms.txt`; delete `public/sitemap.xml`; test `tests/briefing-page.test.js`
**Produces:** `renderBriefing(briefing)`, `renderBriefingList(briefings)`, `renderSitemap(briefings)`, `injectBriefing(html, briefing)`
- [ ] Failing tests: Review Focus 5; only published briefings are public; drafts return 404; text is escaped and masked; canonical links and article data are present; the sitemap keeps the existing pages
- [ ] Implement, run `npm test`, commit

### Task 5: Check it for real
- [ ] Bundle every function, check pages in the browser at desktop and phone width, push, and try the whole flow on the Netlify preview
