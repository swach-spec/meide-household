# Meide Household

A minimalist web app to run your home like a business: monthly budgets, income/expense capture, a bill due-date calendar, household inventory, and monthly statements — shared between you and your wife with real logins.

## What's inside

- **Dashboard** — income vs expenses this month, budget progress bars, bills due soon, low-stock alerts
- **Capture Entry** — one quick form to log income/expenses as they happen
- **Budget** — set a monthly KES estimate per category (Food, Rent, Electricity, Water, Internet, Airtime, Household Shopping, Vacations, School Fees, Club Fees, Other — plus any custom ones you add)
- **Bill Calendar** — recurring bills with due dates, overdue/due-soon flags, one-click "Mark Paid" (which also logs the expense)
- **Inventory** — household stock with reorder levels and low-stock alerts
- **Statements** — monthly budget-vs-actual report, full transaction list, CSV export, print-to-PDF

Both of you log in separately and see the same shared household data in real time (Supabase).

---

## Setup (about 15 minutes)

### 1. Create a free Supabase project
Go to [supabase.com](https://supabase.com) → **New Project**. Pick any name/region, set a database password (save it somewhere), and wait ~2 minutes for it to spin up.

### 2. Run the database schema
In your Supabase project: **SQL Editor → New query**. Open `supabase/schema.sql` from this folder, paste the whole thing in, and click **Run**. This creates all the tables and security rules, and auto-seeds your default budget categories whenever a household is created.

### 3. Get your API keys
In Supabase: **Project Settings → API**. Copy the **Project URL** and the **anon public** key.

### 4. Configure the app
In this folder, copy `.env.example` to a new file named `.env`, and paste in your values:

```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

### 5. Install and run locally
You need [Node.js](https://nodejs.org) installed. Then, in this folder:

```bash
npm install
npm run dev
```

Open the link it prints (usually `http://localhost:5173`).

### 6. Create your account
- Sign up with your email, choose **"Create a new household"**, name it (e.g. "The Kingori Home").
- After signup you'll see an **invite code** — copy it.
- Have your wife sign up separately, choosing **"Join with invite code"** and pasting that code. You'll both now see the same data.

### 7. Deploy so you can use it from your phones
Easiest option — [Netlify](https://netlify.com):
1. Run `npm run build` — this creates a `dist` folder.
2. Drag the `dist` folder into Netlify's "Deploy manually" box.
3. In Netlify: **Site settings → Environment variables**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then trigger a redeploy (Netlify needs the env vars at *build* time, so build again after adding them: `npm run build`, then drag `dist` in again, or connect the site to a Git repo for auto-builds).

Once deployed, bookmark the Netlify link on both your phones — it works like an app in the browser.

---

## Notes on reminders

Bills due within 14 days show on the Dashboard, and the Bill Calendar flags anything overdue or due this week — every time either of you opens the app, you'll see it. This version doesn't send push/SMS/email reminders on its own; if you want actual phone notifications later, the next step would be a scheduled Supabase Edge Function that emails or WhatsApps you a few days before each due date — happy to build that once the core app is in daily use.

## Notes on categories

The 11 default expense categories and 3 income categories are created automatically for every new household. You can add more anytime from the Budget page.
