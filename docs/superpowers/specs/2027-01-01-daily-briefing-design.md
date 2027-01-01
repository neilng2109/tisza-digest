# Daily briefing: design

Approved by the owner in conversation on 1 January 2027.

## Why
The site has few visitors. An original, plain-English daily summary of Hungarian
politics gives people something translated headlines don't, adds a page a day for
search engines, and is worth sharing.

## What the owner approved
- Claude drafts a briefing each day from that day's stored stories: a headline, a
  two-sentence introduction and up to five items of two or three sentences, each
  linking to its sources. Fewer items on quiet days, never padding.
- The owner checks it at 18:00 Budapest time on a private, password-protected page,
  edits if needed, and presses Publish or Discard. Nothing publishes itself. A
  skipped day has no briefing.
- Published briefings go live at once at `/briefing/YYYY-MM-DD`, without a release.
- The homepage shows the latest briefing above the stories. `/briefing` lists them
  all, and each is added to the sitemap.
- Only facts from stored stories may be used. Items without a source are rejected.
- Each page says it was drafted with AI and checked by an editor.
- Claude runs through Netlify AI Gateway, paid from the owner's Netlify credits.
- The owner chooses the password and sets it in Netlify.

## Not included
Email alerts, newsletter, automatic publishing, full-article text, social posting.

## Would make this a failure
- A wrong or invented claim about a real person going live unread.
- Anyone but the owner being able to publish, or to run up AI costs.
- A briefing problem breaking the homepage or the half-hourly news update.

## Approaches considered
1. **Private review page on the site, stored in Netlify Blobs (chosen).** Works on a
   phone, edits in place, publishes without a release.
2. **A daily pull request.** No password needed, but each briefing costs a 15-credit
   release and editing on a phone is awkward.
3. **Publish automatically.** Never misses a day, but mistakes go live unread.

## My calls
- The draft is written at 17:45 so it is ready by 18:00. Netlify schedules run in
  UTC, so the job is scheduled for 15:45 and 16:45 UTC and acts only when it is
  17:45 in Budapest.
- Scheduled functions stop after 30 seconds, so the schedule starts a background
  function, which does the writing. Starting it requires the owner's password.
- Claude returns story numbers, not links. The server turns them into links, so a
  made-up source is impossible.
- Model: `claude-opus-5-6`, one or two calls a day.
- "Today" means stories published since 17:45 the previous day.
- The review page can also write a fresh draft on demand, and correct or withdraw a
  published briefing.
- Writing a draft never overwrites a published briefing.
- Test versions of the site use separate storage, so testing can't publish to the
  live site.
- The swear-word mask also applies to briefings.
- Password: at least 16 characters, otherwise the review page stays closed. Sign-in
  attempts are rate limited. The page is hidden from search engines.
