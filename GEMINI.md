# Project Guidelines & Protocols

## 1. Vercel Deployment Bypass Protocol
When asked to deploy to Vercel or bypass Vercel deployment:
1. Set the Working Directory (Cwd) to the frontend directory: `f:\Hospital-Admission-System-main\Hospital-Admission-System-main\frontend`.
2. Execute:
   `npx vercel --prod --yes --token $env:VERCEL_TOKEN`
3. Allow the command to finish and provide the user with the final production URL.

---

## 2. PWA Service Worker Cache Bypass Protocol
When a "persistent white screen" or changes not reflecting on the live site is reported after deployment:
1. Inspect and update `frontend/public/sw.js`.
2. Ensure Network-First caching strategy is used for fetch events.
3. Bump the `CACHE_NAME` version (e.g., `hospital-app-v9` -> `hospital-app-v10`) to force browser cache invalidation.
4. Deploy the frontend to Vercel using the Vercel Deployment Bypass Protocol.
5. Instruct the user to close all open tabs, open in a new tab, and hard refresh (Ctrl+Shift+R twice).
