# Project Guidelines & Protocols

## 1. Vercel Deployment Bypass Protocol
[SYSTEM INSTRUCTION: VERCEL DEPLOYMENT BYPASS PROTOCOL]
Goal: Deploy the current project to Vercel production by bypassing the blocked GitHub integration.
Context: The GitHub webhook is failing/blocked. We must deploy manually using the Vercel CLI and the token stored in the system environment.

Execution Steps (Execute immediately without asking for further clarification):
1. Use the `run_command` tool in PowerShell.
2. Set the Working Directory (Cwd) to the repository ROOT (e.g., `F:\Hospital-Admission-System-main\Hospital-Admission-System-main`), NOT the `frontend` folder. (Warning: Running from `frontend` will cause a `frontend\frontend` path error because Vercel is already configured to target the frontend directory).
3. Execute the following command to deploy seamlessly without prompts:
   `npx vercel --prod --yes --token $env:VERCEL_TOKEN`
4. Do not loop to check the status. Allow the task to run in the background. Once the system notifies you that it has finished, output the final Vercel Production URL to the user.

---

## 2. PWA Service Worker Cache Bypass Protocol
When a "persistent white screen" or changes not reflecting on the live site is reported after deployment:
1. Inspect and update `frontend/public/sw.js`.
2. Ensure Network-First caching strategy is used for fetch events.
3. Bump the `CACHE_NAME` version (e.g., `hospital-app-v9` -> `hospital-app-v10`) to force browser cache invalidation.
4. Deploy the frontend to Vercel using the Vercel Deployment Bypass Protocol.
5. Instruct the user to close all open tabs, open in a new tab, and hard refresh (Ctrl+Shift+R twice).
