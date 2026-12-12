# Custom Domain & Production Go-Live To-Do List

> **When the user provides the real production domain (e.g. `https://yourdomain.com`), execute every checklist item below in order.**

---

## 1. Hosting & Free-Tier Strategy ($0/month)
- **Recommended Free Setup (Avoids Vercel's 4h Fluid Active CPU cap):** Keep the backend/Next.js container on **Render Free** (`750 server hours/mo`, no 4-hour Active CPU cutoff) and put **Cloudflare Free (orange-cloud DNS proxy)** in front once the custom domain is purchased.
  - Why: Cloudflare caches static files, `/logo.png`, `/images/*`, and `s-maxage=3600` endpoints (`/api/products`, `/api/store/settings`, `/api/store/coupons`) at the edge with **unlimited free CDN bandwidth**, while **Bot Fight Mode** blocks scrapers before they consume Render's `5 GB/mo` outbound bandwidth or `0.15 CPU`.
- **If ever migrating to Vercel Hobby (`100 GB` CDN / `4h` Active CPU):**
  - Pre-render/cache `/product/[slug]` (`generateStaticParams` or `Cache-Control` / `revalidate`) so search bots crawling 181+ product URLs do not invoke serverless functions and consume the 4-hour Active CPU quota.

---

## 2. Cloudflare DNS & Caching Setup (When Custom Domain Is Ready)
- [ ] Add custom domain to **Cloudflare (Free Plan)** and update registrar nameservers to Cloudflare.
- [ ] Point DNS `CNAME` (`@` / `www`) to `vishnu-home-products.onrender.com` with **Proxy Status = Proxied (Orange Cloud)**.
- [ ] In **SSL/TLS -> Overview**, set encryption mode to **Full (strict)**.
- [ ] In **SSL/TLS -> Edge Certificates**, enable **Always Use HTTPS** and **Automatic HTTPS Rewrites**.
- [ ] In **Security -> Bots**, turn ON **Bot Fight Mode** (Free) to protect Render's `0.15 CPU` & `5 GB` bandwidth from scrapers.
- [ ] Add **Cloudflare Cache Rules**:
  - Cache `/api/products*`, `/api/store/settings*`, `/api/store/coupons*`, and `/_next/static/*` (respecting origin `s-maxage` / long edge TTL).
  - **Bypass Cache** on `/api/admin/*`, `/api/orders/*`, `/api/razorpay/*`, `/api/store/auth-*`, `/checkout*`, and `/lucky*`.
- [ ] Add custom domain inside **Render Dashboard -> Service -> Settings -> Custom Domains**.

---

## 3. Codebase Domain Updates (If Domain != `vishnuhomeproducts.in`)
Update hardcoded `vishnuhomeproducts.in` references to use `NEXT_PUBLIC_SITE_URL` / the real domain and support email:
- [ ] [src/app/layout.tsx](file:///d:/VishnuHomeProducts/src/app/layout.tsx) (lines `26`, `42`, `43`, `47`, `61` — OpenGraph URL, JSON-LD `url`, `logo`, `email`)
- [ ] [src/app/product/[slug]/page.tsx](file:///d:/VishnuHomeProducts/src/app/product/%5Bslug%5D/page.tsx) (lines `245`, `247`, `254`, `317`, `323`, `331` — product & breadcrumb JSON-LD)
- [ ] [src/app/robots.ts](file:///d:/VishnuHomeProducts/src/app/robots.ts) & [src/app/sitemap.ts](file:///d:/VishnuHomeProducts/src/app/sitemap.ts) (verify `NEXT_PUBLIC_SITE_URL` fallback + confirm `/lucky` and `/api/` disallowed)
- [ ] [src/app/api/google-shopping-feed/route.ts](file:///d:/VishnuHomeProducts/src/app/api/google-shopping-feed/route.ts) (fallback `baseUrl`)
- [ ] [src/components/admin/views/OtherViews.tsx](file:///d:/VishnuHomeProducts/src/components/admin/views/OtherViews.tsx), [OrdersView.tsx](file:///d:/VishnuHomeProducts/src/components/admin/views/OrdersView.tsx), [LiveCartsView.tsx](file:///d:/VishnuHomeProducts/src/components/admin/views/LiveCartsView.tsx)
- [ ] Legal & support pages: [about/page.tsx](file:///d:/VishnuHomeProducts/src/app/about/page.tsx), [contact/page.tsx](file:///d:/VishnuHomeProducts/src/app/contact/page.tsx), [privacy-policy/page.tsx](file:///d:/VishnuHomeProducts/src/app/privacy-policy/page.tsx), [shipping-policy/page.tsx](file:///d:/VishnuHomeProducts/src/app/shipping-policy/page.tsx), [terms-of-service/page.tsx](file:///d:/VishnuHomeProducts/src/app/terms-of-service/page.tsx), [Footer.tsx](file:///d:/VishnuHomeProducts/src/components/layout/Footer.tsx), [account/page.tsx](file:///d:/VishnuHomeProducts/src/app/account/page.tsx)
- [ ] [src/lib/resend.ts](file:///d:/VishnuHomeProducts/src/lib/resend.ts) (`from` verified domain email once Resend DNS records are verified)

---

## 4. Environment Variables & Production Security (Render / Host)
- [ ] Set `NEXT_PUBLIC_SITE_URL=https://<real-domain>`
- [ ] Set strong custom `ADMIN_PIN` (do NOT leave default fallback)
- [ ] Set strong random `SESSION_SECRET` (do NOT leave dev fallback)
- [ ] Verify `TURSO_DATABASE_URL` & `TURSO_AUTH_TOKEN`
- [ ] Verify `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- [ ] Verify Live `NEXT_PUBLIC_RAZORPAY_KEY_ID` & `RAZORPAY_KEY_SECRET` (and whitelist domain in Razorpay Dashboard)
- [ ] Verify `DELHIVERY_API_TOKEN` & configure Delhivery tracking webhook URL -> `https://<real-domain>/api/delhivery/webhook`
- [ ] Verify `RESEND_API_KEY` + SPF/DKIM DNS records on the real domain
- [ ] In **GitHub Repo -> Settings -> Secrets and variables -> Actions -> Variables**, set `KEEP_ALIVE_URL=https://<real-domain>` (for `.github/workflows/keep-alive.yml` to prevent 15-min Render sleep)

---

## 5. Product Photos & Pre-Launch Checks
- [ ] Once product photos are uploaded to **Cloudinary** (via `/lucky` Catalog), update [ProductCard.tsx](file:///d:/VishnuHomeProducts/src/components/shop/ProductCard.tsx) & [ImageGallery.tsx](file:///d:/VishnuHomeProducts/src/components/product/ImageGallery.tsx) to render `<img>` tags from `product.images[0]` with emoji fallback if placeholder.
- [ ] Submit `https://<real-domain>/sitemap.xml` to Google Search Console & `https://<real-domain>/api/google-shopping-feed` to Google Merchant Center.
