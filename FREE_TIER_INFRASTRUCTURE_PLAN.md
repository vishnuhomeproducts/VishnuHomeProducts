# Vishnu Home Products — Zero-Credit-Card Free-Tier Infrastructure & Global Scaling Plan

> **Objective:** Maintain a 100% free (**\$0/month, ZERO credit card required anywhere**) operational infrastructure for Vishnu Home Products that scales reliably from Bengaluru local delivery to Pan-India and worldwide shipping without hitting compute limits, database pauses, or bandwidth throttles.

---

## 1. Executive Summary & Root Cause Analysis

### What Happened to `nammamangalorefoods`?
Based on the live Vercel telemetry from the sister store (`nammamangalorefoods`), the project came dangerously close to its Hobby tier limits:

| Metric | Observed Usage | Hobby Plan Cap | % Consumed | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Fluid Active CPU** | **2h 40m** | **4h** | **66.7%** | ⚠️ Critical Bottleneck |
| **Function Invocations** | **115,781** | **1,000,000** | **11.6%** | Elevated |
| **Fast Origin Transfer** | **1.86 GB** | **10 GB** | **18.6%** | Moderate |
| **Fast Data Transfer (CDN)**| **2.63 GB** | **100 GB** | **2.6%** | Safe |
| **CDN Requests** | **225,744** | **1,000,000** | **22.6%** | Healthy |
| **Build CPU Minutes** | **13h 24m** | Unmetered (fair use)| Normal | Safe |

### Why Did CPU Spike on a Small Catalog?
1. **Dynamic SSR on Cacheable Pages:** Invocations were triggered on product and catalog pages because response headers lacked edge CDN caching directives (`s-maxage`). Every user visit spun up a node runtime container.
2. **Function Math:** 115,781 invocations × ~80ms average execution time = **~2.57 hours of active CPU time**.
3. **Database Network Latency:** Cold database queries to Supabase held serverless function execution threads open for 200–500ms while waiting for responses, compounding compute duration.
4. **Un-cached Client Polling:** Multiple browser tabs repeatedly queried status endpoints, directly burning through monthly invocation allowances.

---

## 2. Architectural Defenses Built into Vishnu Home Products

To prevent Vishnu Home Products from experiencing the same CPU and function exhaustion, the following core architecture is implemented:

```
┌────────────────────────────────────────────────────────────────────────┐
│              VISHNU HOME PRODUCTS (ZERO CREDIT CARD STACK)             │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│   [ Global End User / Buyer ]                                          │
│                │                                                       │
│                ▼                                                       │
│   [ Edge CDN (Cloudflare Proxy / Netlify / Render) ]                   │
│     ├── 25 Static Pages Cached (0ms CPU, 0 Function Invocations) ──────► 2ms Load
│     │   (Home, About, Shop, Combos, Bulk, Recipes, Policies)           │
│     │                                                                  │
│     └── Cached APIs (s-maxage=3600) & Dynamic Checkout Actions         │
│                │                                                       │
│                ▼                                                       │
│   [ 7 Consolidated Catch-All Serverless / Standalone Routers ]         │
│     ├── /api/orders/[...slug]   ├── /api/razorpay/[...slug]            │
│     ├── /api/admin/[...slug]    ├── /api/delhivery/[...slug]           │
│     ├── /api/products           └── /api/store/[...slug] (/health)     │
│                │                                                       │
│                ▼                                                       │
│   [ Turso LibSQL Cloud DB (AWS Mumbai) — NO CREDIT CARD ]              │
│     ├── orders + products + store_kv (coupons, reviews, settings)      │
│     ├── 1 Billion reads/month FREE & NEVER pauses after inactivity     │
│     └── Media offloaded to Cloudinary CDN (NO credit card)             │
└────────────────────────────────────────────────────────────────────────┘
```

1. **Static Site Generation (SSG) for Most Pages:**
   - In production (`next build`), **25 out of 27 routes** are pre-rendered as `○ (Static)` HTML files.
   - Requests for static pages are served straight from edge CDN cache with **0.00ms of server CPU time**.
2. **1-Hour Edge CDN Caching & 5-Minute Memory Cache:**
   - `/api/products`, `/api/store/settings`, `/api/store/reviews`, and `/api/store/coupons` send `Cache-Control: public, s-maxage=1800..3600, stale-while-revalidate=86400`.
   - `productsStore.ts` caches reads in memory for 5 minutes and invalidates automatically on Admin edits.
3. **Full Turso LibSQL Persistence (`orders`, `products`, `store_kv`):**
   - `src/lib/tursoDb.ts` auto-creates and migrates tables in Turso (`ensureTursoSchema()`) with zero external SDK overhead.
   - Both `ordersStore.ts`, `productsStore.ts`, and `storeData.ts` read/write to Turso (`aws-ap-south-1` Mumbai), giving **1 Billion free row reads/month** with **zero 7-day pause**.
4. **Consolidated Routers & Standalone Docker Build:**
   - API routes stay consolidated into 7 router files, and `next.config.mjs` outputs `standalone` mode (`Dockerfile` + `render.yaml` + `netlify.toml` included).

---

## 3. 100% Zero-Credit-Card Hosting & Database Stack

Every platform below has a generous permanent free plan and **does NOT require any credit card**:

### A. Hosting & Compute Platforms (No Credit Card Required)

| Provider | Credit Card? | Free Bandwidth | Compute / CPU Allowance | Cold Sleep / Notes | Ready Config in Repo |
| :--- | :---: | :--- | :--- | :--- | :--- |
| **Netlify (Free)** | ❌ **NO** | 100 GB / month | 125k serverless functions · 300 build mins/mo | Never sleeps · Native Next.js SSR | [netlify.toml](file:///d:/VishnuHomeProducts/netlify.toml) |
| **Render (Free Web Service)** | ❌ **NO** | 100 GB / month | **750 container hours/month** · 512 MB RAM · Singapore region | Sleeps after 15m idle (solved by Keep-Alive workflow) | [render.yaml](file:///d:/VishnuHomeProducts/render.yaml) & [Dockerfile](file:///d:/VishnuHomeProducts/Dockerfile) |
| **Hugging Face Docker Space** | ❌ **NO** | Unmetered fair-use | **2 vCPU + 16 GB RAM + 50 GB Disk** permanently free | Sleeps after 48h idle (solved by Keep-Alive workflow) | [Dockerfile](file:///d:/VishnuHomeProducts/Dockerfile) |
| **Cloudflare DNS + CDN Proxy** | ❌ **NO** | **UNLIMITED** | Caches static assets & `/api/products` globally | Put in front of Render/Netlify domain for unlimited bandwidth | Edge `Cache-Control` headers |

### B. Database, Media & Email (No Credit Card Required)

| Service | Credit Card? | Free Tier Allowance | Inactivity Pause? | Status in Repo |
| :--- | :---: | :--- | :---: | :--- |
| **Turso (LibSQL)** | ❌ **NO** | **1 Billion reads/month**, 25M writes/mo, 9 GB storage | ❌ **Never pauses** | ✅ **Live & Connected** (`src/lib/tursoDb.ts`) |
| **Cloudinary** | ❌ **NO** | 25 Credits/mo (~25 GB bandwidth + storage + WebP) | ❌ **Never pauses** | ✅ Integrated (`src/lib/cloudinary.ts`) |
| **Resend** | ❌ **NO** | 3,000 transactional emails/month (100/day) | ❌ **Never pauses** | ✅ Integrated (`src/lib/resend.ts`) |
| **GitHub Actions Keep-Alive** | ❌ **NO** | 2,000 mins/mo (private) / Unlimited (public) | Keeps Render/HF awake 24/7 | ✅ Added (`.github/workflows/keep-alive.yml`) |

---

## 4. Scaling Strategy Without Credit Cards: 3-Phase Roadmap

### Phase 1: Netlify Free + Turso + Cloudinary (Instant Serverless — \$0, No Card)
* **Cost:** **\$0.00 / month**, Zero credit card.
* **Why start here:** Sign up on Netlify with GitHub (`netlify.toml` is ready), add your env vars, and deploy in 2 minutes. No sleeping containers, native Next.js 14 SSR, and Turso Mumbai stores all orders/products/coupons/settings.

### Phase 2: Render Free Container + Cloudflare CDN Proxy (\$0, Unlimited CDN Cache, No Card)
* **Cost:** **\$0.00 / month**, Zero credit card.
* **Why move here:** Uses `render.yaml` + `Dockerfile` (750 hrs/mo free in Singapore region — low latency to Bengaluru/India) with `/api/store/health` pinged every 14 minutes by `.github/workflows/keep-alive.yml` so it stays warm 24/7. Put Cloudflare Free DNS Proxy in front of your custom domain for unlimited CDN caching.

### Phase 3: Hugging Face Spaces 16 GB RAM Docker Container (\$0, High-Memory Scale, No Card)
* **Cost:** **\$0.00 / month**, Zero credit card.
* **Why scale here:** When you need heavy server memory (bulk catalog uploads, large spreadsheets, high concurrent traffic) without paying for a VPS, deploy our `Dockerfile` to a **Hugging Face Docker Space** for **2 vCPU + 16 GB RAM + 50 GB Disk** at zero cost.

---

## 5. Production Optimization Checklist

- [x] Pre-render static pages (`○ (Static)`) in `next.config.mjs`
- [x] Consolidate API handlers into 7 routers (`src/app/api/**`)
- [x] Add `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400` to catalog & settings APIs
- [x] Wire Turso LibSQL persistence across `ordersStore.ts`, `productsStore.ts`, and `storeData.ts` (`orders`, `products`, `store_kv`)
- [x] Auto-migrate Turso schema safely on boot (`ensureTursoSchema`)
- [x] Remove all credit-card-requiring providers (Oracle Cloud removed)
- [x] Add `.dockerignore`, `Dockerfile`, `render.yaml`, `netlify.toml`, and `keep-alive.yml`
- [x] Add `/api/store/health` keep-alive & container health check endpoint
- [x] Isolate customer tenant data (`getOrdersForUser`) and shield demo seed orders
- [x] Offload product images to Cloudinary CDN (`src/lib/cloudinary.ts`)

---
*Document maintained by the Vishnu Home Products Engineering Team.*
