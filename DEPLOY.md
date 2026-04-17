# Deploying ClipBot to Render.com

Step-by-step guide. Takes about 10 minutes.

---

## Step 1 — Create a GitHub Repository

1. Go to [github.com](https://github.com) and sign in (create a free account if needed)
2. Click the **+** icon → **New repository**
3. Name it `clipbot`
4. Leave it **Public** (required for Render free tier) or Private (paid)
5. Click **Create repository**

---

## Step 2 — Push the Code to GitHub

On your computer, open a terminal in the `clipbot-web/` folder and run:

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/clipbot.git
git push -u origin main
```

Replace `YOUR_USERNAME` with your GitHub username.

---

## Step 3 — Deploy on Render (one-click via render.yaml)

1. Go to [render.com](https://render.com) and sign in (free account)
2. Click **New** → **Blueprint**
3. Connect your GitHub account when prompted
4. Select the `clipbot` repository
5. Render will auto-detect `render.yaml` and show two services:
   - **clipbot** (Web Service)
   - **clipbot-db** (PostgreSQL)
6. Click **Apply** — Render creates both and wires them together automatically

That's it. Render will:
- Install dependencies (`npm install`)
- Build the app (`npm run build`)
- Start the server (`node dist/index.cjs`)
- Create a free Postgres database and inject `DATABASE_URL` automatically

---

## Step 4 — Get Your Live URL

After ~3 minutes the deploy finishes. Render gives you a URL like:

```
https://clipbot.onrender.com
```

You'll find it in the Render Dashboard under your **clipbot** web service.

---

## Important Notes

### Free tier cold starts
Render's free tier spins down after 15 minutes of inactivity. The first visit after that takes ~60 seconds to wake up. This is normal — upgrade to the $7/mo Starter plan to keep it always-on.

### Free Postgres expiry
The free Render Postgres database **expires after 30 days**. Before it expires, either:
- Upgrade to a paid DB plan (~$7/mo), or
- Create a new free DB on Render and update the `DATABASE_URL` environment variable in your web service settings

### Adding an OpenAI API key (for real LLM clip scoring)
1. In the Render Dashboard, open your **clipbot** web service
2. Go to **Environment** tab
3. Add a new variable: `OPENAI_API_KEY` = `sk-...your key...`
4. Click **Save Changes** — Render redeploys automatically

---

## Updating the App

Every `git push` to `main` triggers an automatic redeploy on Render:

```bash
# Make your changes, then:
git add .
git commit -m "Update something"
git push
```

Render handles the rebuild and restart with zero downtime.
