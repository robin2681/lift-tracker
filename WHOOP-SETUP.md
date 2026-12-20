# Turning on WHOOP auto-sync

When this is set up, you sign in to WHOOP once in the app. After that, your recovery %, HRV, resting heart rate, sleep and strain fill in on their own every time you open the app.

It takes about 15 minutes, once. You need a computer for it.

## Why the drag-and-drop zip isn't enough

WHOOP only shares data with a small server program that holds a secret key. Netlify runs that program for free ("Netlify Functions"). Functions don't run on sites made by dragging in a zip, though. Netlify has to build the site from the source code instead. There are two ways to do that, and you only need one.

---

## Step 1: Put the site on Netlify from source

### Option A: GitHub (recommended, and future updates become automatic)

1. Create a free GitHub account at github.com if you don't have one.
2. Create a new **private** repository, for example `lift-tracker`.
3. Upload the contents of `lift-tracker-source.zip` to it. On the repo page, use **Add file → Upload files**, then drag in everything from the unzipped folder.
4. In Netlify, choose **Add new site → Import an existing project → GitHub**, then pick the repo.
   Netlify reads `netlify.toml` and fills in the build settings itself (build command `npm run build`, publish folder `dist`).
5. Click **Deploy**.

You can also link the repo to the site you already have, so the address stays the same. In Netlify, go to your site → **Site configuration → Build & deploy → Continuous deployment → Link repository**.

### Option B: Netlify CLI, from your computer (no GitHub)

1. Install Node.js (nodejs.org, LTS).
2. Unzip `lift-tracker-source.zip` and open a terminal in that folder.
3. Run these commands one after another:
   ```bash
   npm install
   ```
   ```bash
   npx netlify-cli login
   ```
   ```bash
   npx netlify-cli link
   ```
   When `link` asks, pick your existing site.
   ```bash
   npx netlify-cli deploy --build --prod
   ```

With this option, you repeat the last command whenever the app is updated.

## Step 2: Create your WHOOP developer app

1. Go to **developer-dashboard.whoop.com** and sign in with your normal WHOOP account.
2. Create a team if it asks, then click **Create App**.
3. Fill it in:
   - **Name:** anything, for example `My Lift Tracker`.
   - **Scopes:** tick `read:recovery`, `read:sleep`, `read:cycles` (and `offline` if it's listed).
   - **Redirect URL:**
     `https://YOUR-SITE.netlify.app/.netlify/functions/whoop-callback`
     Replace `YOUR-SITE` with your real Netlify address. If you use a custom domain, use that domain instead.
4. Save. WHOOP shows a **Client ID** and a **Client Secret**.

## Step 3: Give Netlify the two keys

Type these into Netlify yourself. Don't paste them into a chat, an email or the app.

1. In Netlify, go to your site → **Site configuration → Environment variables → Add a variable**.
2. Add `WHOOP_CLIENT_ID` and set it to the Client ID.
3. Add `WHOOP_CLIENT_SECRET` and set it to the Client Secret. Mark it as a secret if Netlify offers that.
4. Go to **Deploys → Trigger deploy → Deploy site**, so the new settings take effect.

## Step 4: Connect

1. Open your site on your phone and go to **Settings → WHOOP → Connect WHOOP**.
2. Sign in to WHOOP and tap **Allow**.
3. The app returns to the Recovery tab and fills in the last two weeks.

From then on, it syncs each time you open the app, at most every 30 minutes. You can also tap ↻ on the Recovery tab.

## Good to know

- **Each device connects separately.** The easiest way is to tap **Connect WHOOP** on each phone or computer you use. Settings also has **"Use WHOOP on another device"**, which copies a connection key. A key shared that way can stop working on one of the two devices when WHOOP renews it. If that happens, tap **Connect WHOOP** on that device again.
- **Your WHOOP sign-in stays private.** The site stores no WHOOP data and keeps no database. Your tokens live only inside an encrypted connection key in your own browser.
- **Disconnecting.** Use **Disconnect** in Settings. You can also remove access from the WHOOP developer dashboard.
- **Manual entry still works.** The WHOOP % box in the daily check-in works without any of this, including in the Claude version of the app.
- **If Settings says "Not set up on this version":** either the site was deployed by drag-and-drop, or the two environment variables are missing. In the second case, add them and trigger a deploy again.
