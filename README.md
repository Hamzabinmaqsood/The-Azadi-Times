# The Azadi Times — Front End (Headless WordPress + Next.js)

WordPress stays where your team writes. This app is the new public website: every article, page, author, category, tag, image and **every existing URL** keeps working.

```
Readers ──► azaditimes.com  (this Next.js app on Hostinger Node.js)
                 │  cached pages, refreshed the moment you publish
                 ▼
            cms.azaditimes.com  (WordPress: wp-admin, REST API, images, Rank Math)
```

## What's inside

| Area | Details |
|---|---|
| **Homepage** | Lead package + live “Latest” rail, Must Read, Kashmir, Public Rights Movement (JKJAAC) spotlight, Opinion & Analysis, World, Across the Region (GB / Ladakh / Dadyal), newsletter, From Our Writers, History & Heritage, Environment, Business & Technology, Travel, Culture, Education / Health / Sport, Join, Multimedia, Islamic World, Explore topics, and an evergreen SEO “About” block. A story never appears twice on the page. |
| **Header** | Date bar, masthead, **sticky, horizontally scrolling section bar** (swipe on mobile, arrows on desktop), trending-topics strip, full section menu, dark mode. |
| **Articles** | Breadcrumbs, reading-progress bar, byline, share (WhatsApp, Facebook, X, Telegram, copy, native share), “Read more” links inside the story, in-article ad, topics, author box, newsletter, comments, related + latest grids. |
| **Listings** | Category (with sub-section chips), tag, author, latest, search, all-topics. WordPress-style `/page/2/` pagination. |
| **Accounts** | Join / sign in / account page / sign out (WordPress users, role *subscriber*). |
| **Newsletter** | Sign-up blocks everywhere → MailPoet. |
| **SEO** | Rank Math titles, descriptions & schema reused per URL; NewsArticle/Breadcrumb/Organization/WebSite JSON-LD fallback; canonical URLs; `max-image-preview:large`; Rank Math sitemaps + RSS served from the new domain; Google News sitemap at `/sitemap-news.xml`; robots.txt. |
| **URL safety** | Any old path ending in a post slug → one 301 to the canonical URL. Unknown URLs ask WordPress how it would redirect (Rank Math redirections, changed slugs). `/?p=123`, `/?s=`, `/amp/`, `/page/N/`, old `/wp-content/` image URLs all keep working. |
| **Performance** | Server-rendered HTML; no client JS for links or images; self-hosted fonts; responsive AVIF/WebP; off-screen sections not rendered until needed; ad space reserved (CLS = 0); AdSense loads only near the slot. |

## 1. WordPress side (one time)

1. **WP Admin → Plugins → Add New → Upload Plugin** → choose `azadi-headless.zip` (built from `wordpress/azadi-headless.php`) → **Install Now** → **Activate**.
2. **Settings → Azadi Headless**: enter the front-end URL (staging: `https://new.azaditimes.com`) and **Save**.
   Copy the two generated secrets into the Hostinger app as `HEADLESS_SECRET` and `REVALIDATE_SECRET`.
3. **Rank Math SEO → Dashboard → switch to _Advanced Mode_**, then **Rank Math SEO → General Settings → Others → “Headless CMS Support” → ON → Save**.
   (Optional — without it the site still builds titles/descriptions/schema itself.)
4. Leave the security plugin blocking `/wp-json/wp/v2/users` — the plugin provides a safe author endpoint.

## 2. Deploy on Hostinger (staging first)

1. Push this folder to a GitHub repo.
2. hPanel → **Websites → Add website → Node.js web app → GitHub** → pick the repo.
   Framework: **Next.js** · Node **22** · Build: `npm run build` · Start: `npm start`.
3. Add the environment variables from `.env.example` (staging values: `SITE_URL=https://new.azaditimes.com`, `WP_URL=https://azaditimes.com`, `SITE_INDEXABLE=false`).
4. Attach the domain `new.azaditimes.com`. Every `git push` redeploys.

## 3. Go-live checklist (domain switch)

1. In hPanel, give WordPress the domain **cms.azaditimes.com** (WordPress → Settings → General: both URLs → `https://cms.azaditimes.com`, or use Hostinger’s “change domain” tool). Keep the same database.
2. Point **azaditimes.com** at the Node.js app.
3. Change env on the app: `WP_URL=https://cms.azaditimes.com`, `SITE_URL=https://azaditimes.com`, `SITE_INDEXABLE=true` → redeploy.
4. WP Admin → Settings → Azadi Headless: front-end URL `https://azaditimes.com`, tick **Send old-theme visitors to the new site** → Save.
5. Google Search Console: submit `https://azaditimes.com/sitemap_index.xml` and `/sitemap-news.xml`; watch *Pages → Not found* for a week.
6. Spot-check old links from Google results — each should open directly or with a single 301.

## Urdu edition (azaditimes.com/urdu)

The Urdu WordPress is a separate install at `cms.azaditimes.com/urdu`. The new front end renders it right-to-left
(Nastaliq headlines, Naskh text) at the **same addresses** as before:

| Address | Served by |
|---|---|
| `/urdu/`, `/urdu/4848/`, `/urdu/category/…/`, `/urdu/tag/…/`, `/urdu/latest/`, `/urdu/search/` | new front end (`src/app/(ur)/urdu`) |
| Elementor pages and tools (`/urdu/urdu-typing-test/`, `/urdu/horoscope/…`), author archives, `/urdu/feed/`, `/urdu/sitemap.xml` | passed through to the Urdu WordPress (`/api/urdu-wp`), links rewritten to azaditimes.com |
| `/urdu/wp-admin/`, `/urdu/wp-login.php` | redirect to `cms.azaditimes.com/urdu/…` |

Sections, colours and the home page are built from the Urdu categories automatically (biggest first).
SEO titles, descriptions and schema come from All in One SEO.

**One-time:** install `azadi-headless.zip` (v1.2) on the Urdu WordPress too (`cms.azaditimes.com/urdu/wp-admin` → Plugins → Upload).
In Settings → Azadi Headless set Front-end URL `https://azaditimes.com`, paste the same **Revalidate secret** as the English site's
`REVALIDATE_SECRET`, and tick *Send old-theme visitors to the new site*. New Urdu posts then appear instantly.

## Reader accounts & Azadi Premium

- **Free account** (email or *Continue with Google*): listen to articles, save stories, comment, newsletter, and a few Premium stories a month.
- **Premium**: no ads (English + Urdu), unlimited Premium stories, members' newsletter, ★ badge.
- **Lock a story:** when editing a post tick **Premium (members only)** (sidebar box). Readers see the first 3 paragraphs.
- **Prices & payment details:** WordPress → Settings → **Azadi Membership** (Rs/$ prices, card checkout links, JazzCash/Easypaisa/bank text, WhatsApp number, free Premium reads per month).
- **Payments (JazzCash / Easypaisa / Raast / bank):** readers upload the receipt + transaction ID on `/membership/`; you check it in your wallet/bank app and press **Approve** under **Payments** in the WordPress menu (reader becomes Premium and is emailed). Manual alternative: Users → Edit user → **Azadi membership**. A payment provider can also call the webhook shown on the settings page.
- **Social sign-in:** `NEXT_PUBLIC_GOOGLE_CLIENT_ID`; Facebook: `NEXT_PUBLIC_FACEBOOK_APP_ID` + `FACEBOOK_APP_SECRET` (redirect URI `https://azaditimes.com/api/auth/facebook/callback/`).
- **Bots:** honeypot + timing check + disposable-email block + rate limits always on. Add Cloudflare Turnstile keys (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`) for the invisible robot check, and `NEXT_PUBLIC_GOOGLE_CLIENT_ID` for Google sign-in.

## Editing the site

- Brand colours, fonts, spacing: `src/app/globals.css` (top of file).
- Section bar order and labels, homepage blocks and their order: `src/config/sections.ts`.
- Social links, page slugs, tagline: `src/config/site.ts`.
- New posts appear within seconds of publishing (WordPress pings `/api/revalidate/`); everything also refreshes every 5 minutes as a safety net.

## Local development

```bash
cp .env.example .env.local   # fill in values
npm install
npm run dev                  # http://localhost:3000
```
