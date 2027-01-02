# Grouping repeated stories

**Goal:** several outlets covering one event appear as one card, so the homepage is shorter and easier to scan.

**Approaches considered**
- Matching shared words: free, but on 31 live stories it scored wrong pairs above right ones.
- Claude Opus 5.6: about $25 a month at 25 runs a day.
- **Claude Haiku 5.5 (chosen by the owner):** under $1 a month by the same estimate.

**How it works**
- `update-news` saves the news, then calls the background function `/api/group-stories`.
- Claude gets the stories of the last 48 hours and returns groups covering the same specific event. When in doubt, stories stay separate.
- It is asked only when there is a story it hasn't seen.
- A group is frozen once one of its stories is older than 48 hours. Its stories aren't sent again, so groups can't grow into a whole topic.
- Groups of more than 8 stories are ignored as a likely mistake.
- Groups live in the Blobs store `groups` (`groups-test` outside production), apart from the news. If grouping fails, stories appear one by one.

**On the page:** the newest article leads, or the newest video if there is no article. "Also covered by" links to every other story. Topic buttons match any story in the group.

**Testing by hand:** signed-in editors can start it from `/review`.
