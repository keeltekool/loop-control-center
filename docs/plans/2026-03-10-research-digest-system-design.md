# SÕEL — Research & Daily Digest System Design

**Date:** 2026-03-10
**Status:** Design approved, ready for PRD

## The Big Picture

SÕEL ("sieve") is a multi-layer system for automated web research, content curation, and presentation. It sifts through the noise and surfaces what's worth reading.

- **Powered by:** Claude Code (user's subscription, zero API costs)
- **Orchestrated by:** Loop Control Center (LCC)
- **Stored in:** Google Sheets
- **Presented via:** SÕEL web app (Next.js on Vercel)

## System Architecture

```
┌─────────────────────────────────────────┐
│       LOOP CONTROL CENTER (LCC)         │  Control Plane
│  - Source configs (which sites/feeds)   │
│  - Topic/keyword configs                │
│  - Schedule (cron expressions)          │
│  - Enable/disable per source/workflow   │
│  - Multi-step workflow prompts          │
└──────────────────┬──────────────────────┘
                   │ triggers via CronCreate
                   ▼
┌─────────────────────────────────────────┐
│       CLAUDE CODE SESSION               │  Execution Engine (FREE)
│  Runs multi-step loop workflows:        │
│  1. Scrape  — fetch content from web    │
│  2. Extract — HTML→markdown, og:image   │
│  3. Analyze — score, summarize, tag     │
│  4. Store   — append to Google Sheets   │
│  5. Report  — log run result to LCC     │
└──────────────────┬──────────────────────┘
                   │ writes to
                   ▼
┌─────────────────────────────────────────┐
│       GOOGLE SHEETS                     │  Database Layer
│  "Articles" tab — all scraped content   │
│  "Config" tab — section definitions     │
│  Dedup by URL — skip already-stored     │
└──────────────────┬──────────────────────┘
                   │ reads from
                   ▼
┌─────────────────────────────────────────┐
│       SÕEL WEB APP                      │  Presentation Layer
│  - Newspaper/magazine-style UI          │
│  - Today's top picks (scored by Claude) │
│  - Summary preview → click to original  │
│  - Sections driven by Config tab        │
│  - Visual cards with og:image thumbs    │
└─────────────────────────────────────────┘
```

## Brand Identity

| Element | Value |
|---------|-------|
| **Name** | SÕEL |
| **Meaning** | "Sieve" — filtering signal from noise |
| **Primary color** | Ink Black `#1A1A2E` |
| **Accent color** | Amber `#FFD166` |
| **Background** | Warm parchment (off-white, not pure white) |
| **Personality** | Editorial, calm, curated, intelligent |
| **Project slug** | `soel` |
| **Directory** | `C:\Users\Kasutaja\Claude_Projects\soel` |

### Full Color Palette

```
Primary:     #1A1A2E (Ink Black — headlines, nav, strong elements)
  -900:      #0D0D17
  -800:      #1A1A2E
  -700:      #2D2D4A
  -600:      #3F3F66
  -500:      #525282
  -400:      #7575A8
  -300:      #9E9EC8
  -100:      #E8E8F4
  -50:       #F4F4FA

Accent:      #FFD166 (Amber — featured badges, CTAs, highlights)
  -600:      #CC9900
  -500:      #FFD166
  -200:      #FFF0B3
  -100:      #FFFAE0

Background:
  bg-base:     #F5F3EE (warm parchment)
  bg-surface:  #FFFFFF (white cards/panels)
  bg-elevated: #FDFCF9 (slightly warmer)
  bg-muted:    #EBE8E2 (skeletons, placeholders)

Text:
  text-primary:   #1A1A2E (near-black)
  text-secondary: #4A5568 (muted gray)
  text-muted:     #94A3B8 (light tertiary)
  text-inverse:   #FFFFFF

Border:
  border-default: #E3E0D9 (subtle warm)
  border-strong:  #C9C5BC
  border-brand:   #1A1A2E

Semantic:
  success: #16A34A
  warning: #D97706
  error:   #DC2626
  info:    #0369A1

Category colors (per-section, defined in Config tab):
  claude-code:  #1A1A2E bg:#E8E8F4
  ai-tools:     #0D4F4F bg:#E6F5F5
  tutorials:    #7B3F00 bg:#FFF4E6
  news:         #374151 bg:#F3F4F6
```

## Fonts (Google Fonts — same as event-radar)

| Role | Font | Weights | Usage |
|------|------|---------|-------|
| Display | Fraunces | 700, 900 | Headlines, hero text, section titles |
| Body | DM Sans | 300, 400, 500 | Body text, summaries, descriptions |
| Label | Epilogue | 600, 700, 900 | Category badges, section labels, tags (uppercase) |
| Mono | JetBrains Mono | 400, 500 | Scores, data, metadata |

## Control Layer — Where Settings Live

| Setting | Location |
|---------|----------|
| Which sources to scrape (URLs, RSS feeds, Substacks) | LCC loop config / loop prompt |
| Keywords and topics to search for | LCC loop prompt |
| How often to run | LCC cron expression |
| Enable/disable per source | LCC dashboard toggle |
| Scoring criteria & relevance rules | Inside the loop prompt |
| Section definitions (name, filter, order, enabled) | Google Sheets "Config" tab |
| What gets surfaced | SÕEL reads Sheets, filters by score/date/section config |

### Config Tab Schema (Google Sheets)

| Column | Type | Example |
|--------|------|---------|
| section_name | string | "Top Picks" |
| source_filter | string | "" (all) or "substack" or "blog" |
| category_filter | string | "" (all) or "claude-code" |
| min_score | number | 8 |
| max_articles | number | 5 |
| sort_order | number | 1 |
| display_style | string | "hero" / "grid" / "list" |
| enabled | boolean | TRUE |

Claude can edit this Config tab live via gws-sheets skills — no redeployment needed.

## Scraping Layer — Free Tools Only

**Primary: markitdown (Microsoft)**
- Python package, converts any URL to clean markdown
- Also extracts metadata: title, author, date
- `pip install markitdown`, then `"C:/Python313/python.exe" -m markitdown <url>`
- Static HTML — no JS rendering needed for most content sites

**Secondary: Rtrvr MCP (already installed)**
- `mcp__claude_ai_Rtrvr` tools: `cloud_scrape`, `extract_from_tab`, `get_page_data`
- For JS-rendered pages that markitdown can't handle
- Browser-based extraction when needed

**Image extraction:**
- Scrape `og:image` meta tag from each article URL during extraction
- Store image URL in the `image_url` column
- SÕEL renders these as article thumbnails (like event-radar cards)

**For Substack specifically:**
- RSS feeds (`newsletter.substack.com/feed`) — cleanest, structured data
- Substack search pages for discovery across all Substacks
- markitdown for full article content extraction

**No paid tools.** No Firecrawl, no API keys for scraping.

## Storage Layer — Google Sheets

Using existing `gws-sheets` skills (already connected via Google Workspace CLI).

### Articles Tab Schema

| Column | Type | Description |
|--------|------|-------------|
| date | date | Publication date of the article |
| title | string | Article title |
| author | string | Author name |
| url | string | Full URL (used for dedup) |
| image_url | string | og:image URL for thumbnail |
| source | string | e.g. "substack", "blog", "news" |
| source_name | string | e.g. "Simon Willison", "Anthropic Blog" |
| category | string | e.g. "claude-code", "ai-tools", "tutorials" |
| summary | string | Claude-generated 2-3 sentence summary |
| score | number | Relevance score 1-10 (Claude-assigned) |
| full_text_md | string | Full article as markdown (truncated if >10k chars) |
| scraped_at | datetime | When this was scraped |
| status | string | "new", "featured", "archived" |

### Dedup Logic
- Before storing, read existing URLs from Sheet
- Skip any URL already present
- Only append genuinely new articles

## Loop Workflow — Multi-Step Prompt Pattern

Each research loop is a multi-step workflow stored as a prompt in LCC:

```
Step 1: DISCOVER — Find new articles
  - Fetch RSS feeds for known sources
  - Search Substack/web for keyword matches
  - Collect list of candidate URLs

Step 2: FILTER — Remove already-scraped URLs
  - Read existing URLs from Google Sheet via gws-sheets-read
  - Skip any URL already in the sheet

Step 3: EXTRACT — Get article content + image
  - Use markitdown to convert each new URL to markdown
  - Parse: title, author, date, full text
  - Extract og:image URL from HTML head

Step 4: ANALYZE — Score and summarize (Claude's brain)
  - Read each article's markdown
  - Assign relevance score 1-10 based on criteria in prompt
  - Write 2-3 sentence summary
  - Assign category tags

Step 5: STORE — Append to Google Sheets
  - Use gws-sheets-append to add new rows
  - Include all columns: title, author, url, image_url, summary, score, etc.

Step 6: REPORT — Log run to LCC
  - POST run result to LCC API
  - Include: articles found, articles new, top score, duration
```

## SÕEL Web App — Presentation Layer

### Tech Stack
- **React + Vite** (NOT Next.js — lighter, right-sized for a read-only app)
- **Tailwind CSS**
- **PWA** — installable on phone home screen, offline caching of loaded articles
- Deployed on **Vercel** (Vite deploys to Vercel just fine)
- Fetches from Google Sheets API directly (public sheet or API key)
- CSS custom properties (`--soel-*`) for design tokens
- No database, no backend, no SSR — Sheets is the source of truth
- **Mobile-first design** — primary use case is phone

### Pages

**`/` — Today's Digest (homepage)**
- Date header: "Tuesday, March 10, 2026"
- Sections rendered dynamically from Config tab
- Each section shows articles matching its filters
- "Previous days" link at bottom → `/archive`
- Hero section for highest-scored article(s) of the day

**`/article/[id]` — Article Preview**
- Claude-generated summary prominently displayed
- Article metadata: author, source, date, score, category badge
- og:image as hero/header image
- "Read Original" button → opens source URL in new tab
- "Related articles" section at bottom (same category, similar scores)

**`/archive` — Past Digests**
- Simple list of past dates with article counts
- Click a date → loads that day's digest view

### Component Architecture

```
Layout
├── Navbar (SÕEL logo, date, archive link)
├── DigestPage
│   ├── DateHeader
│   ├── HeroSection (top 1-2 articles, large cards with image)
│   ├── DigestSection (repeated per Config tab entry)
│   │   ├── SectionHeader (title, "see all" link)
│   │   ├── ArticleCard (thumbnail, title, author, summary snippet, score)
│   │   └── ArticleRow (compact list variant)
│   └── ArchiveLink
├── ArticlePage
│   ├── ArticleHero (image, title, metadata)
│   ├── ArticleSummary (Claude's summary)
│   ├── ReadOriginalCTA
│   └── RelatedArticles
└── Footer
```

### Article Card (visual card with og:image)
```
┌──────────────────────────────┐
│  [og:image thumbnail]        │
│                              │
│  CLAUDE CODE · 9/10          │  ← category badge + score (mono)
│  How I Built a Full App      │  ← title (Fraunces bold)
│  with Claude Code in 2h      │
│  by Simon Willison            │  ← author (DM Sans, secondary)
│  A walkthrough of building... │  ← summary snippet (DM Sans)
│  SUBSTACK · 2h ago           │  ← source + time (Epilogue label)
└──────────────────────────────┘
```

### Article Row (compact list variant)
```
┌────┬──────────────────────────────────────────────┐
│ 9  │  How I Built a Full App with Claude Code      │
│    │  Simon Willison · Substack · 2h ago           │
└────┴──────────────────────────────────────────────┘
```

### Key UI Behaviors
- Skeleton loading with shimmer animation on page load
- Empty state when no articles for a section/day
- Category badges with per-category colors (from Config tab or palette)
- Score displayed in mono font with amber highlight for 8+
- Responsive: single column mobile, multi-column desktop
- Section separation via `border-b`, not card wrappers

## Design Token System (`--soel-*`)

Same structure as event-radar but with SÕEL brand values:
- 8pt spacing grid
- Border radii: sm=4px, md=8px, lg=12px (never xl/2xl)
- Shadow scale (dropdowns/modals only, NOT cards)
- Typography scale with clamp() for responsive display
- Transitions: fast=150ms, base=250ms, slow=400ms
- Z-index stack: base→raised→dropdown→sticky→nav→modal→toast
- Container max-width: 1280px

## Build Order

### Phase 1: SÕEL Web App (BUILD FIRST)
- Scaffold React + Vite + PWA project at `C:\Users\Kasutaja\Claude_Projects\soel`
- Design tokens, fonts, globals.css (`--soel-*` custom properties)
- All components (Navbar, HeroSection, DigestSection, ArticleCard, ArticleRow, ArticlePage)
- Google Sheets data fetching (public sheet or API key)
- PWA manifest + service worker for mobile install + offline
- Mobile-first responsive design
- Deploy to Vercel
- Populate with test data in a Sheet to validate UI

### Phase 2: First Research Loop — Substack Claude Code Articles
- Install markitdown
- Create Google Sheet with Articles + Config tabs
- Write multi-step loop prompt
- Register in LCC
- Test run manually, verify articles appear in SÕEL
- Enable on daily schedule

### Phase 3: Add More Sources
- Each new source = a new loop in LCC (or added to existing loop prompt)
- Same SÕEL app, same Sheet, just more rows flowing in
- Sources to consider: tech blogs, HN, Reddit, Twitter/X, newsletters

### Phase 4: LCC Enhancements (if needed)
- Source management UI in LCC dashboard
- Per-source config (keywords, scoring criteria)
- Run history with article counts

## Key Decisions

1. **Claude Code subscription = the AI engine.** Zero API costs. All scoring, summarizing, relevance filtering happens inside loop execution.
2. **Google Sheets = the database + config.** No backend to build. Visible, editable, queryable via gws skills. Config tab controls sections live.
3. **LCC = the control plane.** Loop prompts contain the full workflow logic. Toggle sources on/off from the dashboard.
4. **markitdown = primary scraper.** Free, open source, handles most content sites. Rtrvr MCP as fallback for JS-heavy pages.
5. **SÕEL app = read-only.** Just renders what's in the Sheets. No write operations.
6. **og:image = article thumbnails.** Scraped during extraction, stored in Sheet, rendered as visual cards.
7. **Summary-first UX.** Article cards show summary snippet. Click → preview page with full summary + "Read Original" CTA.

## Windows Compatibility Notes (from CrateDig learnings)

- All POST requests must use Node.js `https` module, NOT curl (UTF-8 encoding breaks on Windows)
- Avoid `/tmp/` paths — use `$LOCALAPPDATA/Temp/` or inline variables
- Use `node -e` for JSON processing instead of python/jq when possible
- markitdown is Python-based — verify it works via `"C:/Python313/python.exe" -m markitdown`

## First Use Case: Substack Claude Code Daily Digest

**Sources to seed:**
- Search Substack for "Claude Code" articles
- Known Substacks covering AI/dev tools (to be curated)
- RSS feeds where available

**Scoring criteria (in loop prompt):**
- 9-10: Directly about Claude Code features, tutorials, workflows
- 7-8: About AI coding assistants with Claude Code mentions
- 5-6: General AI development tools, tangentially related
- 1-4: Barely related, skip for digest

**Initial Config tab sections:**

| section_name | category_filter | min_score | max_articles | display_style | sort_order |
|-------------|-----------------|-----------|--------------|---------------|------------|
| Top Picks | | 8 | 3 | hero | 1 |
| Claude Code | claude-code | 5 | 10 | grid | 2 |
| AI Tools | ai-tools | 5 | 8 | grid | 3 |
| Worth Reading | | 5 | 10 | list | 4 |
