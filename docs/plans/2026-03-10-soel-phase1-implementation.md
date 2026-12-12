# SÕEL Phase 1 — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build and deploy the SÕEL daily digest web app — a read-only, mobile-first PWA that renders AI-curated articles from Google Sheets.

**Architecture:** React + Vite SPA with Tailwind CSS. Client-side routing via React Router. Data fetched directly from Google Sheets API (public sheet). PWA via vite-plugin-pwa for mobile install + offline. Deploy to Vercel.

**Tech Stack:** React 19, Vite, TypeScript, Tailwind CSS 4, React Router 7, vite-plugin-pwa, Google Sheets API v4

**Design Reference:** `docs/plans/2026-03-10-research-digest-system-design.md` (full color palette, fonts, component specs)

**Event-Radar Reference:** `C:\Users\Kasutaja\Claude_Projects\event-radar\src\` (inline style patterns, card layouts, hero section, design token CSS variables)

---

### Task 1: Scaffold Vite + React + TypeScript project

**Files:**
- Create: `C:\Users\Kasutaja\Claude_Projects\soel\` (entire project)

**Step 1:** Scaffold project
```bash
cd C:\Users\Kasutaja\Claude_Projects
npm create vite@latest soel -- --template react-ts
cd soel
```

**Step 2:** Install dependencies
```bash
npm install react-router-dom
npm install -D tailwindcss @tailwindcss/vite vite-plugin-pwa
```

**Step 3:** Configure Vite with Tailwind + PWA plugins in `vite.config.ts`

**Step 4:** Create GitHub repo + push
```bash
git init && git add -A && git commit -m "feat: scaffold Vite + React + TS project"
gh repo create soel --public --source=. --push
```

---

### Task 2: Design tokens + fonts + globals.css

**Files:**
- Create: `src/index.css` (design tokens, typography classes, layout, skeleton animation)
- Modify: `index.html` (Google Fonts links)

**Step 1:** Add Google Fonts to `index.html`
```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Fraunces:wght@700;900&family=DM+Sans:wght@300;400;500&family=Epilogue:wght@600;700;900&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
```

**Step 2:** Write `src/index.css` with full `--soel-*` token system:
- Colors: Primary (#1A1A2E scale), Accent (#FFD166 scale), Background (parchment), Text, Border, Semantic, Category colors
- Fonts: `--soel-font-display: 'Fraunces'`, `--soel-font-body: 'DM Sans'`, `--soel-font-label: 'Epilogue'`, `--soel-font-mono: 'JetBrains Mono'`
- Spacing: 8pt grid (`--soel-space-1` through `--soel-space-24`)
- Typography: sizes xs through 6xl, weights, line heights, letter spacing
- Border radii: sm=4px, md=8px, lg=12px (never xl/2xl per CLAUDE.md)
- Shadows: xs/sm/md/lg (dropdowns/modals ONLY, never cards)
- Layout: container max 1280px, nav height 56px
- Transitions: fast=150ms, base=250ms, slow=400ms
- Z-index stack: base→raised→dropdown→sticky→nav→modal→toast
- Typography utility classes: `.soel-display-xl`, `.soel-display-lg`, etc.
- Layout: `.soel-container` with responsive padding
- Skeleton shimmer animation (`.soel-skeleton`)
- CSS reset (same pattern as event-radar)
- Body: DM Sans, parchment bg, antialiased
- Tailwind `@theme inline` bridge
- Mobile responsive overrides

**Step 3:** Commit
```bash
git add -A && git commit -m "feat: design tokens, fonts, globals.css"
```

---

### Task 3: Types, constants, and mock data

**Files:**
- Create: `src/lib/types.ts`
- Create: `src/lib/constants.ts`
- Create: `src/lib/mock-data.ts`

**Step 1:** Define TypeScript types in `src/lib/types.ts`:
```typescript
export interface Article {
  id: string;          // row index or generated
  date: string;        // ISO date
  title: string;
  author: string;
  url: string;
  imageUrl: string;
  source: string;      // "substack", "blog", "news"
  sourceName: string;  // "Simon Willison", "Anthropic Blog"
  category: string;    // "claude-code", "ai-tools", "tutorials"
  summary: string;
  score: number;       // 1-10
  scrapedAt: string;
  status: string;      // "new", "featured", "archived"
}

export interface SectionConfig {
  sectionName: string;
  sourceFilter: string;
  categoryFilter: string;
  minScore: number;
  maxArticles: number;
  sortOrder: number;
  displayStyle: "hero" | "grid" | "list";
  enabled: boolean;
}
```

**Step 2:** Define constants in `src/lib/constants.ts`:
```typescript
export const CATEGORIES = [
  { value: "claude-code", label: "Claude Code", color: "#1A1A2E", bg: "#E8E8F4" },
  { value: "ai-tools", label: "AI Tools", color: "#0D4F4F", bg: "#E6F5F5" },
  { value: "tutorials", label: "Tutorials", color: "#7B3F00", bg: "#FFF4E6" },
  { value: "news", label: "News", color: "#374151", bg: "#F3F4F6" },
];
```

**Step 3:** Create realistic mock data in `src/lib/mock-data.ts`:
- 12-15 mock articles with varied scores (5-10), categories, sources
- 4 section configs matching design doc (Top Picks, Claude Code, AI Tools, Worth Reading)
- Use real-looking titles, authors, summaries about Claude Code / AI tools

**Step 4:** Commit
```bash
git add -A && git commit -m "feat: types, constants, mock data"
```

---

### Task 4: Google Sheets data fetching layer

**Files:**
- Create: `src/lib/sheets.ts`
- Create: `src/lib/utils.ts`

**Step 1:** Write `src/lib/sheets.ts`:
```typescript
const SHEET_ID = import.meta.env.VITE_GOOGLE_SHEET_ID;
const API_KEY = import.meta.env.VITE_GOOGLE_API_KEY;

export async function fetchArticles(): Promise<Article[]> { ... }
export async function fetchConfig(): Promise<SectionConfig[]> { ... }
```
- Fetch from `https://sheets.googleapis.com/v4/spreadsheets/{id}/values/{range}?key={key}`
- Parse row arrays into typed objects
- Sort articles by date desc, score desc
- Handle empty sheets gracefully (return empty arrays)

**Step 2:** Write `src/lib/utils.ts`:
- `formatDate(iso: string)` — "Tuesday, March 10, 2026" format
- `formatRelativeTime(iso: string)` — "2h ago", "yesterday"
- `filterArticles(articles, config)` — apply section filters
- `getCategoryStyle(category: string)` — return {color, bg} for category badge
- `getArticlesForSection(articles, sectionConfig)` — filter + sort + limit

**Step 3:** Create `.env.local` with placeholder values:
```
VITE_GOOGLE_SHEET_ID=
VITE_GOOGLE_API_KEY=
```

**Step 4:** Add `.env.local` to `.gitignore`

**Step 5:** Commit
```bash
git add -A && git commit -m "feat: Google Sheets data layer + utils"
```

---

### Task 5: App shell — Layout, Router, Navbar

**Files:**
- Modify: `src/App.tsx` (router setup)
- Modify: `src/main.tsx` (BrowserRouter wrapper)
- Create: `src/components/Navbar.tsx`
- Create: `src/components/Footer.tsx`
- Create: `src/components/Layout.tsx`

**Step 1:** Set up React Router in `src/main.tsx`:
```tsx
import { BrowserRouter } from "react-router-dom";
// Wrap <App /> in <BrowserRouter>
```

**Step 2:** Configure routes in `src/App.tsx`:
```tsx
import { Routes, Route } from "react-router-dom";
// Routes: "/" → DigestPage, "/article/:id" → ArticlePage, "/archive" → ArchivePage
```

**Step 3:** Build `Navbar.tsx`:
- Fixed position, glassmorphism bg (parchment with blur)
- SÕEL text logo (Fraunces 900, ink black) — left side
- Today's date formatted — center/right
- Archive link — right side
- Hide archive link on mobile, show hamburger or just date
- Pattern: follow event-radar Navbar inline styles with `--soel-*` tokens

**Step 4:** Build `Footer.tsx`:
- Simple footer with "Curated by SÕEL" text
- Ink black bg, inverse text
- Links: Archive, About (placeholder)

**Step 5:** Build `Layout.tsx`:
- Wraps Navbar + children + Footer
- Adds nav-height spacer div

**Step 6:** Remove Vite boilerplate (App.css, default App.tsx content, assets/react.svg)

**Step 7:** Commit
```bash
git add -A && git commit -m "feat: app shell — router, navbar, footer, layout"
```

---

### Task 6: ArticleCard component

**Files:**
- Create: `src/components/ArticleCard.tsx`

**Step 1:** Build ArticleCard following event-radar EventCard pattern:
- og:image thumbnail (16:9 aspect ratio, object-fit cover)
- Fallback placeholder when no image (SVG icon on muted bg)
- Category badge (pill, positioned over image — Epilogue uppercase, per-category color)
- Score badge (JetBrains Mono, amber bg for 8+)
- Title (Fraunces bold, 2-line clamp)
- Author (DM Sans, secondary color)
- Summary snippet (DM Sans, 2-line clamp)
- Source + relative time footer (Epilogue label, border-top separator)
- Hover: translateY(-2px) + shadow-md transition
- Border: 1px solid border-default, radius-md
- NO card shadow at rest (CLAUDE.md rule)

**Step 2:** Commit
```bash
git add -A && git commit -m "feat: ArticleCard component"
```

---

### Task 7: ArticleRow component

**Files:**
- Create: `src/components/ArticleRow.tsx`

**Step 1:** Build compact list variant:
- Score on left (large mono font, amber highlight for 8+)
- Title + metadata on right (author · source · time)
- Single row, border-bottom separator
- Hover: bg-elevated transition
- Clickable (wraps in Link)

**Step 2:** Commit
```bash
git add -A && git commit -m "feat: ArticleRow component"
```

---

### Task 8: HeroSection component

**Files:**
- Create: `src/components/HeroSection.tsx`

**Step 1:** Build hero following event-radar HeroSection pattern:
- Takes top 1-2 highest-scored articles
- Main hero: full-width card with og:image background, gradient overlay, title + metadata on bottom
- Optional secondary card (side-by-side on desktop, stacked on mobile)
- Category badge + score overlay
- Title in Fraunces 900, white text over gradient
- Summary snippet below title
- Author + source metadata
- Mobile: single column, reduced heights

**Step 2:** Commit
```bash
git add -A && git commit -m "feat: HeroSection component"
```

---

### Task 9: DigestSection component

**Files:**
- Create: `src/components/DigestSection.tsx`
- Create: `src/components/SectionHeader.tsx`

**Step 1:** Build SectionHeader:
- Section title (Fraunces bold)
- Article count or "see all" link
- Bottom border separator (NOT card wrapper)

**Step 2:** Build DigestSection:
- Takes a SectionConfig + filtered articles
- Renders SectionHeader
- Based on `displayStyle`:
  - `"hero"` → HeroSection
  - `"grid"` → CSS grid of ArticleCards (auto-fill, minmax 300px)
  - `"list"` → list of ArticleRows in bordered container
- Empty state when no articles match filters
- Skeleton loading state

**Step 3:** Commit
```bash
git add -A && git commit -m "feat: DigestSection + SectionHeader components"
```

---

### Task 10: DigestPage (homepage)

**Files:**
- Create: `src/pages/DigestPage.tsx`

**Step 1:** Build the main digest page:
- DateHeader: "Tuesday, March 10, 2026" (Fraunces display, large)
- Fetch articles + config (from mock data initially, swap to Sheets later)
- Loading state: skeleton shimmer for each section
- For each enabled section config (sorted by sortOrder):
  - Filter articles by section's filters (category, source, min_score)
  - Render DigestSection
- Archive link at bottom
- Empty state: "No articles today" with illustration

**Step 2:** Commit
```bash
git add -A && git commit -m "feat: DigestPage homepage"
```

---

### Task 11: ArticlePage (article detail)

**Files:**
- Create: `src/pages/ArticlePage.tsx`

**Step 1:** Build article preview page:
- Route: `/article/:id`
- Get article by ID from data (find by row index)
- ArticleHero: og:image as full-width header image with gradient
- Category badge + score
- Title (Fraunces 900, large display)
- Metadata bar: author · source · date · score
- ArticleSummary: Claude's summary prominently displayed (DM Sans, larger text, bordered left with amber)
- "Read Original" CTA button (ink black bg, amber hover, opens URL in new tab)
- RelatedArticles: 3 articles from same category, rendered as ArticleCards in grid
- Back link to digest at top

**Step 2:** Commit
```bash
git add -A && git commit -m "feat: ArticlePage article detail"
```

---

### Task 12: ArchivePage

**Files:**
- Create: `src/pages/ArchivePage.tsx`

**Step 1:** Build archive page:
- Route: `/archive`
- Group articles by date
- List of dates with article counts
- Click date → navigate to `/?date=YYYY-MM-DD` or filter digest by date
- Simple list layout, clean typography

**Step 2:** Commit
```bash
git add -A && git commit -m "feat: ArchivePage"
```

---

### Task 13: Wire up data — mock → Sheets toggle

**Files:**
- Modify: `src/pages/DigestPage.tsx`
- Modify: `src/pages/ArticlePage.tsx`
- Modify: `src/pages/ArchivePage.tsx`
- Create: `src/lib/data.ts`

**Step 1:** Create `src/lib/data.ts` — data provider that:
- Checks if `VITE_GOOGLE_SHEET_ID` env var is set
- If set: fetch from Google Sheets API via `sheets.ts`
- If not: return mock data from `mock-data.ts`
- Cache fetched data in memory (avoid re-fetching on navigation)
- Export: `useArticles()` and `useConfig()` hooks

**Step 2:** Update all pages to use `useArticles()` and `useConfig()` hooks

**Step 3:** Commit
```bash
git add -A && git commit -m "feat: data provider with mock/sheets toggle"
```

---

### Task 14: PWA manifest + service worker

**Files:**
- Modify: `vite.config.ts` (VitePWA plugin config)
- Create: `public/soel-icon-192.png` (or SVG)
- Create: `public/soel-icon-512.png`
- Modify: `index.html` (meta tags for PWA)

**Step 1:** Configure VitePWA in `vite.config.ts`:
```typescript
VitePWA({
  registerType: "autoUpdate",
  manifest: {
    name: "SÕEL — Daily Digest",
    short_name: "SÕEL",
    description: "AI-curated daily digest",
    theme_color: "#1A1A2E",
    background_color: "#F5F3EE",
    display: "standalone",
    icons: [...]
  },
  workbox: {
    runtimeCaching: [
      { urlPattern: /sheets\.googleapis\.com/, handler: "NetworkFirst" },
      { urlPattern: /fonts\.googleapis\.com/, handler: "CacheFirst" }
    ]
  }
})
```

**Step 2:** Add PWA meta tags to `index.html`:
- `<meta name="theme-color" content="#1A1A2E">`
- `<meta name="apple-mobile-web-app-capable" content="yes">`
- Apple touch icon link

**Step 3:** Generate simple PWA icons (SVG-based, ink black + amber)

**Step 4:** Commit
```bash
git add -A && git commit -m "feat: PWA manifest + service worker"
```

---

### Task 15: Build verification + responsive check

**Step 1:** Run build
```bash
cd C:\Users\Kasutaja\Claude_Projects\soel
npm run build
```
Expected: Clean build, no TypeScript errors

**Step 2:** Run dev server, open in browser via chrome-devtools MCP

**Step 3:** Check:
- Homepage renders with mock data
- All sections display correctly
- ArticleCard hover effects work
- Navigate to article detail page
- Navigate to archive
- Mobile responsive (resize viewport)
- Console: no JS errors
- Network: no 4xx/5xx

**Step 4:** Fix any issues found

**Step 5:** Commit fixes if any

---

### Task 16: Deploy to Vercel

**Step 1:** Deploy
```bash
cd C:\Users\Kasutaja\Claude_Projects\soel
npx vercel --prod
```

**Step 2:** Verify deployment via chrome-devtools MCP:
- Load live URL
- Check all pages render
- Check console for errors
- Test mobile viewport
- Verify PWA install prompt appears

**Step 3:** Create STACK.md
```markdown
# SÕEL — STACK.md
## Services
| Service | Purpose |
|---------|---------|
| Vercel | Frontend hosting |
| Google Sheets API | Data source (articles + config) |

## Dev Server
cd C:\Users\Kasutaja\Claude_Projects\soel
npm run dev

## Deployment
npx vercel --prod
```

**Step 4:** Commit
```bash
git add -A && git commit -m "feat: deploy to Vercel + STACK.md"
```

---

### Task 17: Create Google Sheet + populate test data

**Step 1:** Create Google Sheet via gws-sheets skill:
- Name: "SÕEL Data"
- Tab 1: "Articles" with column headers matching schema
- Tab 2: "Config" with section definitions

**Step 2:** Populate Articles tab with 10-15 test articles (real or realistic)

**Step 3:** Populate Config tab with 4 sections:
| section_name | source_filter | category_filter | min_score | max_articles | sort_order | display_style | enabled |
|---|---|---|---|---|---|---|---|
| Top Picks | | | 8 | 3 | 1 | hero | TRUE |
| Claude Code | | claude-code | 5 | 10 | 2 | grid | TRUE |
| AI Tools | | ai-tools | 5 | 8 | 3 | grid | TRUE |
| Worth Reading | | | 5 | 10 | 4 | list | TRUE |

**Step 4:** Make sheet publicly readable (or get API key)

**Step 5:** Add Sheet ID + API key to `.env.local` and Vercel env vars

**Step 6:** Verify app loads real data from Sheets

**Step 7:** Commit env example
```bash
git add -A && git commit -m "feat: Google Sheet integration with live data"
```

---

## Completion Criteria

- [ ] App loads at `/` with today's articles grouped into sections
- [ ] Article cards show image, category badge, score, title, author, summary, source
- [ ] Click card → `/article/:id` with full summary + "Read Original" CTA
- [ ] Archive page lists past dates
- [ ] Mobile-first responsive design (single column on phone)
- [ ] PWA installable on phone
- [ ] Deployed to Vercel
- [ ] Google Sheet connected with live data
- [ ] STACK.md documented
