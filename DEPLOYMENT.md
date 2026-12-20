# Production Deployment Guide (100% Free Tier)

Quest of the Flag ships with a production Node.js + WebSocket backend (`server/index.mjs`) that serves both the compiled React frontend (`dist/`) and the real-time multiplayer room engine (`/ws`) from a single service — so players anywhere in the world can join with a 6-digit Game PIN on any Wi-Fi or mobile data network.

---

## Step 1: Connect & Push to Your GitHub Repository

Run these commands in your project folder to link and push to `https://github.com/MGLogicDev/QOTF-QuestOFTheFlag-`:

```bash
git add -A
git commit -m "Production ready: React/TS arena redesign, physics tug-of-war, and WebSocket backend"
git remote add origin https://github.com/MGLogicDev/QOTF-QuestOFTheFlag-.git
git push -u origin ui-declutter-icons
```

Then on GitHub, open a Pull Request to merge `ui-declutter-icons` into `main` (or deploy `ui-declutter-icons` directly on Render).

---

## Step 2: Deploy Frontend + WebSocket Backend on Render (Free)

Render's **Free Web Service** natively supports Node.js and persistent WebSockets (`wss://`) with automatic HTTPS.

1. Sign up for free at [render.com](https://render.com) using your GitHub account.
2. Click **New +** → **Blueprint** (or **Web Service**).
3. Connect your `quest-of-the-flag` GitHub repository.
   - If you chose **Blueprint**, Render automatically reads `render.yaml` — just click **Apply**.
   - If you chose **Web Service**, enter:
     - **Runtime:** `Node`
     - **Build Command:** `npm install --include=dev && npm run build`
     - **Start Command:** `npm start`
     - **Instance Type:** `Free`
     - **Health Check Path:** `/api/health`
4. Click **Deploy**. Wait ~2 minutes for the build to finish.
5. Render will give you a live HTTPS URL such as:
   `https://quest-of-the-flag.onrender.com`

---

## Step 3: (Optional) Keep the Free Server Awake with UptimeRobot (Free)

Render's free tier spins down after 15 minutes of inactivity (waking up in ~25 seconds on the next visit). To keep it instant during events:

1. Create a free account at [uptimerobot.com](https://uptimerobot.com).
2. Click **Add New Monitor**:
   - **Monitor Type:** `HTTP(s)`
   - **URL:** `https://quest-of-the-flag.onrender.com/api/health`
   - **Monitoring Interval:** `5 minutes`
3. Save — your `/api/health` endpoint will stay warm!

---

## Step 4: Play Together From Anywhere

1. **Host:** Open your live `https://...onrender.com` URL and click **Host Match**.
2. **Share:** Copy the **6-digit Game PIN** or click **Copy Invite Link** (`?pin=XXXXXX`) and send it to players on any Wi-Fi or mobile network.
3. **Players:** Open the link (or visit the site → **Join with PIN**), enter the PIN, pick a nickname/avatar/team, and play live!
