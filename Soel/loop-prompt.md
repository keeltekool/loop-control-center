## Loop Control Center — Managed Task
- Loop ID: b4b870cf-6333-4f49-991e-630ca40b515b
- Project: soel
- Name: SÕEL digest scraper

## Pre-flight: Check if still enabled

1. Read the LCC API key from `C:\Users\Kasutaja\Claude_Projects\loop-control-center\.env.local` — extract the `API_KEY` value.
2. Fetch the loop status:
   ```
   curl -s -H "Authorization: Bearer <API_KEY>" https://loop-control-center.vercel.app/api/loops/b4b870cf-6333-4f49-991e-630ca40b515b
   ```
3. Parse the JSON response. If `"enabled"` is `false`, report as skipped and STOP:
   ```
   curl -s -X POST -H "Authorization: Bearer <API_KEY>" -H "Content-Type: application/json" \
     https://loop-control-center.vercel.app/api/loops/b4b870cf-6333-4f49-991e-630ca40b515b/runs \
     -d '{"status":"skipped","summary":"Loop disabled in dashboard","durationMs":0}'
   ```
   Then stop — do not proceed with the task.

## Task: Scrape all feeds and write to SÕEL Google Sheet

Record the start time now (use `date +%s` via Bash) for duration tracking.

### Step 1: Read the source list

Read the CSV file at:
`C:\Users\Kasutaja\Claude_Projects\loop-control-center\Soel\sources\top_ai_substack_authors.csv`

CSV columns (skip header row):
- Column 1: Rank
- Column 2: Author Name → Sheet column C
- Column 3: Newsletter Name → Sheet column G
- Column 4: URL (not used for fetching)
- Column 5: Feed URL → the actual URL to fetch
- Column 6: Focus / Angle (not used)
- Column 7: Free? (not used)
- Column 8: Type → `substack`, `rss`, or `youtube`

You should get 26 sources total.

**Two groups based on Type:**
- Rows with type `substack` (ranks 1-11) → these write to the **Articles** tab
- Rows with type `rss` or `youtube` (ranks 12-26) → these write to the **IndieArticles** tab

### Step 2: Fetch feeds

For each source, use WebFetch to fetch the **Feed URL** (column 5) directly. Do NOT append `/feed` — the Feed URL is already the complete feed URL.

Extract from each RSS/Atom feed item (`<item>` or `<entry>`):
- **title** — `<title>` text
- **url** — `<link>` href
- **pubDate** — `<pubDate>` or `<published>` or `<updated>`
- **content** — `<description>` or `<content:encoded>` or `<media:description>` — used for scoring
- **imageUrl** — **MANDATORY EXTRACTION. Try these sources IN ORDER, use the FIRST match:**
  1. `<enclosure>` element with `type` starting with `image/` → use its `url` attribute
  2. `<media:thumbnail>` element → use its `url` attribute
  3. `<media:content>` element with `medium="image"` → use its `url` attribute
  4. `<content:encoded>` or `<description>` HTML contains an `<img` tag → extract the `src` attribute of the FIRST `<img` found (use regex: `<img[^>]+src=["']([^"']+)["']`)
  5. Only if ALL four above fail → empty string `""`

  **DO NOT skip image extraction. DO NOT default to empty string without trying all 5 sources.**
  Most Substack feeds put the hero image inside `<content:encoded>` as an `<img>` tag — source #4 is critical.
  Log a count at the end: "Images extracted: X/Y articles had images."

Collect articles from ALL feeds into a single list, keeping track of which group each article belongs to (substack vs rss/youtube). If a feed fails to load, log the error and continue with remaining feeds — do not stop the entire run.

### Step 3: Deduplicate against existing Sheet data

Read existing URLs from BOTH tabs:
```
gws sheets +read --spreadsheet 1LKyQp9VD4YD3O-ixOQ6yxl-a-Ud_wvTyRABxn_IlugU --range 'Articles!D:D'
gws sheets +read --spreadsheet 1LKyQp9VD4YD3O-ixOQ6yxl-a-Ud_wvTyRABxn_IlugU --range 'IndieArticles!D:D'
```

Combine both URL lists. Compare each fetched article URL against this combined list. Drop any article whose URL already exists. Keep a count of duplicates skipped.

### Step 4: Score and summarize each new article

For each new (non-duplicate) article, analyze the RSS content and produce a score, category, and summary.

**IMPORTANT: Use the correct scoring rubric based on the article's group.**

#### Substack group (Articles tab) — Claude Code / AI tools relevance:

**Score (1-10):**
- 9-10: Directly about Claude Code (features, tutorials, workflows, tips, CLI usage)
- 7-8: AI coding tools broadly (Cursor, Copilot, vibe coding, AI-assisted development)
- 5-6: General AI/LLM content with a developer angle
- 3-4: Tangentially related (productivity, tech industry, business)
- 1-2: Off-topic (marketing, non-tech, lifestyle)

**Category — pick exactly one:**
- `claude-code` — article is primarily about Claude Code
- `ai-tools` — article is about AI coding/productivity tools
- `tutorials` — article is a how-to or step-by-step guide
- `news` — article is industry news, announcements, or analysis

#### Indie group (IndieArticles tab) — indie AI builders relevance:

**Score (1-10):**
- 9-10: Indie builder shipping an AI-powered product — showing stack, revenue, or launch
- 7-8: Build-in-public with AI tools, practical AI app development, vibe coding projects
- 5-6: General AI tooling or dev content with a builder angle
- 3-4: Tangentially related (generic startup, non-AI tech, enterprise)
- 1-2: Off-topic (politics, marketing fluff, non-tech)

**Score floor for indie group: DROP any article scoring below 6.** Do not write it to the Sheet. High-volume feeds (HN, Product Hunt, Medium) generate lots of noise — only quality content gets through.

**Category — pick exactly one:**
- `shipping` — launched product, Show HN, Product Hunt launch, app demo
- `building` — build log, progress update, stack decision, architecture post
- `tools` — AI tool review, framework comparison, developer workflow
- `revenue` — monetization, pricing, indie business, MRR update
- `tutorials` — how-to, step-by-step guide for building AI apps
- `news` — industry news, announcements, analysis

**Summary:** Write 1-2 sentences that hook the reader — what is this article about and why should they care? This is a teaser, not the full content. Keep it under 200 characters.

**Date:** Convert the RSS pubDate to `YYYY-MM-DD` format.

### Step 5: Write new articles to the Sheet

Split the scored articles into two batches based on their group.

**Batch 1: Substack articles → Articles tab**
**Batch 2: Indie articles (score 6+) → IndieArticles tab**

For each batch, format as a JSON array of rows matching columns A-M:

```
[
  ["YYYY-MM-DD", "Title", "Author Name", "https://article-url", "https://image-url-or-empty", "source-type", "Newsletter Name", "category", "Summary hook text", "score_as_string", "", "ISO-datetime-now", "new"],
  ...
]
```

Column mapping:
- A: date (YYYY-MM-DD from pubDate)
- B: title (article title)
- C: author (Author Name from CSV)
- D: url (article URL — the dedup key)
- E: imageUrl (enclosure/thumbnail image URL or empty string "")
- F: source (the Type from CSV: "substack", "rss", or "youtube")
- G: sourceName (Newsletter Name from CSV)
- H: category (from the appropriate rubric above)
- I: summary (1-2 sentence hook, under 200 chars)
- J: score (integer 1-10)
- K: "" (reserved, always empty)
- L: scrapedAt (current ISO datetime, e.g. "2026-03-28T04:00:00Z")
- M: status (always "new")

Write each batch to its respective tab. IMPORTANT: All values must be strings (including score — use "7" not 7). Use the raw Sheets API to append multi-row data correctly:

```bash
# Substack batch → Articles tab
node -e "const fs=require('fs'); fs.writeFileSync('C:/Users/Kasutaja/AppData/Local/Temp/soel-articles.json', JSON.stringify({values: SUBSTACK_ROWS_ARRAY}))"

gws sheets spreadsheets values append \
  --params '{"spreadsheetId": "1LKyQp9VD4YD3O-ixOQ6yxl-a-Ud_wvTyRABxn_IlugU", "range": "Articles!A1:M1", "valueInputOption": "USER_ENTERED"}' \
  --json "$(cat C:/Users/Kasutaja/AppData/Local/Temp/soel-articles.json)"

# Indie batch → IndieArticles tab
node -e "const fs=require('fs'); fs.writeFileSync('C:/Users/Kasutaja/AppData/Local/Temp/soel-indie-articles.json', JSON.stringify({values: INDIE_ROWS_ARRAY}))"

gws sheets spreadsheets values append \
  --params '{"spreadsheetId": "1LKyQp9VD4YD3O-ixOQ6yxl-a-Ud_wvTyRABxn_IlugU", "range": "IndieArticles!A1:M1", "valueInputOption": "USER_ENTERED"}' \
  --json "$(cat C:/Users/Kasutaja/AppData/Local/Temp/soel-indie-articles.json)"
```

NOTE: Do NOT use `gws sheets +append --json-values` with `xargs` for multi-row data — it flattens nested arrays into one row. Always use the raw `values.append` API with `--json '{"values": [...]}'` for bulk inserts.

If a batch has no new articles (all duplicates or all feeds failed), skip that batch.

### Error handling

| Error | Action |
|-------|--------|
| RSS feed unreachable / timeout | Skip that feed, continue with others, note in summary |
| gws CLI fails (auth, network) | Report error to LCC, stop — do not partial-write |
| All feeds empty / no new posts | Report "no new posts found", normal success completion |
| gws auth expired | Report error with message "gws auth expired — run gws auth to refresh" |

## Post-run: Report results

Calculate duration: `current_time - start_time` in milliseconds.

Build a summary string like:
- "Checked 26 feeds (2 failed). Articles tab: 7 new, 3 dupes skipped. IndieArticles tab: 12 new (4 dropped below score 6), 5 dupes skipped."
- "Checked 26 feeds, no new posts found"

Report to LCC:
```
curl -s -X POST \
  -H "Authorization: Bearer <API_KEY>" \
  -H "Content-Type: application/json" \
  https://loop-control-center.vercel.app/api/loops/b4b870cf-6333-4f49-991e-630ca40b515b/runs \
  -d '{"status":"success","summary":"the summary string","durationMs":elapsed_ms}'
```

If any critical error occurred (gws CLI completely failed, all feeds unreachable), use `"status":"error"` instead and describe the error in the summary.
