# Zero-Credit-Card Deployment Guide for Vishnu Home Products

This repository is pre-configured to deploy across **100% Free Cloud Platforms that require NO credit card** (`\$0/month` forever).

---

## What Is Already Configured in This Repository

| Component | Purpose | No-Card Provider | Config / File |
| :--- | :--- | :--- | :--- |
| **Database** | Orders, Products, Coupons, Reviews, Settings | **Turso (LibSQL AWS Mumbai)** | [src/lib/tursoDb.ts](file:///d:/VishnuHomeProducts/src/lib/tursoDb.ts) |
| **Image CDN** | Auto-WebP compression & image hosting | **Cloudinary** | [src/lib/cloudinary.ts](file:///d:/VishnuHomeProducts/src/lib/cloudinary.ts) |
| **Emails** | Order confirmation emails | **Resend** | [src/lib/resend.ts](file:///d:/VishnuHomeProducts/src/lib/resend.ts) |
| **Container** | Standalone Next.js 14 production Docker build | **Render / Hugging Face / Docker** | [Dockerfile](file:///d:/VishnuHomeProducts/Dockerfile), [.dockerignore](file:///d:/VishnuHomeProducts/.dockerignore) |
| **Render Blueprint** | 1-click free Singapore container (750 hrs/mo) | **Render.com** | [render.yaml](file:///d:/VishnuHomeProducts/render.yaml) |
| **Netlify Config** | 1-click native Next.js deployment | **Netlify** | [netlify.toml](file:///d:/VishnuHomeProducts/netlify.toml) |
| **Keep-Alive Ping** | Prevents free container sleep every 14 mins | **GitHub Actions** | [.github/workflows/keep-alive.yml](file:///d:/VishnuHomeProducts/.github/workflows/keep-alive.yml) |

> **Important:** Oracle Cloud has been intentionally excluded because it asks for credit card verification. None of the options below ask for a credit card.

---

## Option 1 (Easiest): Deploy on Netlify Free (No Credit Card, Zero Sleep)

1. Go to [https://app.netlify.com](https://app.netlify.com) and **Sign up with GitHub** (no card required).
2. Click **Add new site** → **Import an existing project** → **Deploy with GitHub**.
3. Select `vishnuhomeproducts/VishnuHomeProducts`.
4. Netlify automatically detects [netlify.toml](file:///d:/VishnuHomeProducts/netlify.toml):
   - **Build command:** `npm run build`
   - **Publish directory:** `.next`
5. Under **Site configuration → Environment variables**, add:
   - `TURSO_DATABASE_URL` = *(from your `.env.local`)*
   - `TURSO_AUTH_TOKEN` = *(from your `.env.local`)*
   - `NEXT_PUBLIC_SITE_URL` = `https://your-site.netlify.app`
   - `NEXT_PUBLIC_RAZORPAY_KEY_ID` = *(your Razorpay key)*
   - `RAZORPAY_KEY_SECRET` = *(your Razorpay secret)*
   - `DELHIVERY_API_TOKEN` = *(your Delhivery token)*
6. Click **Deploy site**.

---

## Option 2 (Dedicated Container): Deploy on Render Free (Singapore Region, No Card)

Render gives **750 free container hours per month** without a credit card, and deploys directly in **Singapore** (very fast ping to Bengaluru & India).

### Step 1: 1-Click Blueprint Deploy
1. Go to [https://dashboard.render.com](https://dashboard.render.com) and **Sign up with GitHub** (no credit card required).
2. Click **New +** → **Blueprint**.
3. Select `vishnuhomeproducts/VishnuHomeProducts`.
4. Render automatically reads [render.yaml](file:///d:/VishnuHomeProducts/render.yaml) (`plan: free`, `region: singapore`, `healthCheckPath: /api/store/health`).
5. Paste your secret environment variables (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `NEXT_PUBLIC_SITE_URL`, Razorpay/Cloudinary/Delhivery keys) when prompted.
6. Click **Apply** → Your app is live on `https://vishnu-home-products.onrender.com`!

### Step 2: Keep Render Awake 24/7 (Free, Prevents 15-Minute Sleep)
1. Go to your GitHub repo **Settings** → **Secrets and variables** → **Actions** → **Variables** tab.
2. Click **New repository variable**:
   - **Name:** `KEEP_ALIVE_URL`
   - **Value:** `https://vishnu-home-products.onrender.com` *(no trailing slash)*
3. GitHub Actions ([.github/workflows/keep-alive.yml](file:///d:/VishnuHomeProducts/.github/workflows/keep-alive.yml)) will now automatically ping `/api/store/health` every 14 minutes — keeping the server warm 24/7 for free.

---

## Option 3 (16 GB RAM Free Powerhouse): Hugging Face Docker Space (No Card)

Hugging Face Spaces gives **2 vCPU + 16 GB RAM + 50 GB Disk** permanently free with zero credit card!

1. Create a free account at [https://huggingface.co](https://huggingface.co).
2. Click **New Space** → Name it `vishnu-home-products`.
3. Select **Space SDK**: **Docker** → **Blank** → **Public**.
4. In Space **Settings → Variables and secrets**, add:
   - Variable `PORT` = `7860` *(or set `PORT=3000` with `app_port: 3000` in Space README)*
   - Secret `TURSO_DATABASE_URL`, Secret `TURSO_AUTH_TOKEN`, Secret `RAZORPAY_KEY_SECRET`, etc.
5. Push this repo (our [Dockerfile](file:///d:/VishnuHomeProducts/Dockerfile) works automatically!) and point `KEEP_ALIVE_URL` in GitHub Actions to your HF Space URL so it stays warm.

---

## Option 4: Cloudflare CDN Proxy (Unlimited Free Bandwidth, No Card)

To make sure even 1,000,000+ monthly product image & page views cost **\$0 bandwidth**:
1. Add your custom domain (e.g., `vishnuhomeproducts.in`) to **Cloudflare DNS** (Free Plan, no card).
2. Enable the orange cloud (**Proxied**) pointing to your Render or Netlify site.
3. Cloudflare automatically caches all static pages, `/api/products`, `/api/store/settings`, and assets at Mumbai/Bengaluru/Chennai edge servers with **unlimited free bandwidth**.

> **Note on Cloudflare Pages vs Workers:** Earlier when creating a Cloudflare Worker, there were no Next.js build fields because Cloudflare separates **Workers** (small scripts) from **Pages** (Git deployments). For full Node.js Next.js APIs (Razorpay SDK + Turso + Delhivery), **Netlify** or **Render + Cloudflare Proxy** gives you full compatibility with zero hassle and zero credit card!

---

## Local Development & Docker Check
```bash
# Development server
npm run dev

# Production container locally
docker compose up --build -d
```
Visit [http://localhost:3000](http://localhost:3000).
