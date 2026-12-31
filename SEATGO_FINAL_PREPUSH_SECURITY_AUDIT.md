# SeatGo – Final Pre-Push Security & Deployment Audit

**Audit Date:** 2026-12-30  
**Branch Audited:** `feature/seatgo-multi-service-foundation` (HEAD: `b8c2ff041ebf5c91827b9ba8d586039f2d1a970f`)  
**Base Branch:** `main` (`72c4a4a`, unchanged and in sync with `origin/main` and `origin/DEPLOY`)  
**Mode:** Strictly read-only. No code, Git branches, commits, staging area, remotes, or databases were modified.

---

## Executive Decision: **SAFE AFTER REQUIRED ACTIONS**

- **Commits `35a0a8b` (Goods backend) and `040cd10` (Goods frontend + Vitest tests)** contain **zero exposed credentials** and are **safe to push** as a backup branch (`git push origin 040cd10:refs/heads/feature/seatgo-multi-service-foundation`).
- **Commit `b8c2ff0` (project status reports & master roadmap)** should **NOT** be pushed to a public repository because the reports document internal security weaknesses and deployment topology. Keep those reports local or in a private vault.

---

## 1. Repository Security Audit

### Credential & Secret Scan
Scanned the full diff `main..feature/seatgo-multi-service-foundation` (and isolated `72c4a4a..040cd10`) for connection strings, API keys, secrets, tokens, default passwords, and `.env` files.

| Check | Commits `35a0a8b` + `040cd10` | Commit `b8c2ff0` (Reports) |
| --- | --- | --- |
| `.env` files committed | **None** | **None** |
| MongoDB Atlas URI / password | **None** (0 matches) | **None** (only generic reminder text) |
| Cloudinary API secret / key | **None** (0 matches) | **None** |
| JWT secret / `SUPERADMIN_PIN` value | **None** (0 matches) | **None** (variable names only) |
| Hardcoded/default passwords | **None** (0 matches) | **None** |
| Private document access regression | **None** (uses `authenticated` + signed URLs) | N/A |

### Sensitive Disclosures in Commit `b8c2ff0` (Reports)
No literal secrets appear, **but** publishing these three Markdown files in a public repository discloses exploitable internal posture:
1. **Shared `SUPERADMIN_PIN` flaw:** Discloses that `/api/auth/admin-pin` signs in as the newest active admin and creates audit-attribution ambiguity.
2. **Taxi verification gaps:** Discloses that insurance/permit are not required and `licence.expiresOn` is not rechecked after approval.
3. **Exact rate-limit thresholds:** Lists exact request caps for `adminPinLimiter`, `loginLimiters`, `registerLimiter`, etc.
4. **Retention purge gap:** Discloses that expired files are purged without checking active approvals/disputes.
5. **Deployment topology & history note:** Mentions exact Vercel/Render URLs and notes that an Atlas password was previously shared in chat.

---

## 2. Git Commit Audit

| Verification Item | Result | Evidence |
| --- | --- | --- |
| `main` unchanged | **PASS** | `main` is at `72c4a4a`, matching `origin/main` (`72c4a4a`). |
| `origin/DEPLOY` unchanged | **PASS** | `origin/DEPLOY` is at `72c4a4a` (local `DEPLOY` ref is behind at `4e794fd`). |
| Exactly 3 intended commits ahead of `main` | **PASS** | `35a0a8b`, `040cd10`, `b8c2ff0`. |
| Commit 1 (`35a0a8b`) = Goods backend | **PASS** | 41 files (`server/` + `README.md`), `+5147 / -38`. |
| Commit 2 (`040cd10`) = Goods frontend + Vitest | **PASS** | 28 files (`client/`), `+2876 / -10`. |
| Commit 3 (`b8c2ff0`) = Reports & roadmap only | **PASS** | 3 Markdown files at repo root (`+1843`). |
| First two commits standalone (no dependency on commit 3) | **PASS** | Zero code, test, or build dependency on any report Markdown file. |

---

## 3. Vercel Deployment Audit

Inspected [client/vercel.json](file:///d:/SeatGo/client/vercel.json):
```json
{
  "rewrites": [
    {
      "source": "/((?!api/).*)",
      "destination": "/index.html"
    }
  ]
}
```
- **Production branch:** **Must be checked manually in Vercel Dashboard → Project → Settings → Git** (cannot be determined from `vercel.json`).
- **Preview deployments:** By default, Vercel creates a **Preview Deployment** for every pushed non-production branch. Because `client/vercel.json` contains neither `git.deploymentEnabled` nor `ignoreCommand`, **pushing this branch will likely trigger a Vercel Preview Deployment**.
- **How to prevent a preview deploy without affecting production:**
  - In **Vercel Dashboard → Project → Settings → Git → Ignored Build Step**, or add `git.deploymentEnabled: { "feature/seatgo-multi-service-foundation": false }` in `client/vercel.json` (in a later commit if desired), **or**
  - Enable **Deployment Protection (Vercel Authentication)** for Preview environments so previews aren't publicly accessible.

---

## 4. Render Deployment Audit

Inspected [render.yaml](file:///d:/SeatGo/render.yaml):
- `autoDeploy: true` is **enabled**.
- `branch:` is **not specified** in `render.yaml`.
- **Which branch Render deploys from:** **Must be checked manually in Render Dashboard → `seatgo` service → Settings → Build & Deploy → Branch.** Do **not** assume it is `main` (earlier setup targeted `DEPLOY`).
- **Will pushing `feature/seatgo-multi-service-foundation` trigger a deploy?**
  - **No**, *unless* Render is manually configured to track that branch or PR Previews are enabled in Render Dashboard.
- **Database/env impact if deployed:** `render.yaml` does not contain secrets (`sync: false` for `MONGODB_URI`, `CLIENT_URL`, and Cloudinary credentials). However, if the backend *does* deploy, `server/src/models/index.ts` builds new Goods collections/indexes automatically at startup.

---

## 5. MongoDB & Credential Safety

- **Atlas password rotation status:** **UNKNOWN.**
  - Cannot be verified without connecting to MongoDB Atlas or inspecting secrets (both prohibited by audit rules).
  - Local `server/.env` file metadata shows last modified `2026-12-29 14:48:11`, which is **before** the previous backend report recommended rotation — so there is **no evidence** it has been rotated since.
- **Recommendation:** Rotate the MongoDB Atlas database user password **manually** in Atlas → Database Access, update `MONGODB_URI` in Render Environment Variables and local `server/.env`, and verify production continues healthy.

---

## 6. Final Recommendation & Pre-Push Checklist

**Decision:** **SAFE AFTER REQUIRED ACTIONS**

### Required Actions Before Pushing
1. **Push ONLY the first two code commits** (exclude `b8c2ff0` containing the internal reports if the repo is public):
   ```powershell
   git push origin 040cd10:refs/heads/feature/seatgo-multi-service-foundation
   ```
   *(If the GitHub repository is confirmed **Private**, pushing `b8c2ff0` is acceptable, though keeping internal security reports out of Git is still cleaner.)*
2. **Verify Vercel Dashboard → Settings → Git:** confirm production branch, and check whether preview deployments should be ignored or protected.
3. **Verify Render Dashboard → Settings → Build & Deploy:** confirm the tracked branch (`main` vs `DEPLOY`) and confirm PR Previews are disabled if you do not want a deploy on push.
4. **Rotate the MongoDB Atlas password** (currently **UNKNOWN**) and update Render + local `server/.env`.
5. **Confirm this audit report (`SEATGO_FINAL_PREPUSH_SECURITY_AUDIT.md`) is NOT staged or committed** before pushing.
