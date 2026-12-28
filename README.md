# CampusVoice

CampusVoice is a feedback intelligence dashboard for campus life. Students can share feedback about hostels, mess food, teaching, Wi-Fi, hygiene, classrooms, and more. The dashboard shows campus mood, sentiment trends, category issues, and alerts.

## Why this demo is reliable
This project is built as a **static web app** (no Streamlit, no sleeping backend). The main demo can be hosted on GitHub Pages and will open reliably.

- **Login page is the landing page** with Login / Sign up + **Skip for now** (guest view)
- **Login required to give feedback / report a problem** — if a guest clicks the feedback button, the login page appears first, then the feedback form opens after login
- If already logged in, the feedback form opens directly (no login prompt)
- Top-right shows the **logged-in user's name + Logout**, otherwise **Login / Sign up**
- Accounts and submissions are saved in the **same browser** (localStorage)
- Preloaded sample campus feedback is included so visitors see an active dashboard

## Features
- Login / Sign up (email + password) + guest skip
- Dashboard-first after entry (overall campus mood/stats)
- Feedback form opens only on click (Give Feedback / Report a problem)
- Anonymous feedback with optional name
- Categories: Hostel, Mess/Food, Teaching/Staff, Classroom, Wi-Fi, Washroom/Hygiene, Cleanliness, Security, Administration, Other
- Sentiment labels: Positive / Neutral / Negative
- Filters: time range, category, sentiment, search, urgent only
- Category mood cards, sentiment trend, top keywords
- Alerts / needs attention panel
- Dark/Light mode toggle (changeable by users)
- My Submissions page

## Run locally
```bash
cd projects/campus-voice/web
npm install
npm run dev
```

## Deploy to GitHub Pages (always opens)
```bash
cd projects/campus-voice/web
npm install
npm run build
```
The build outputs to `docs/` at the repo root. On GitHub, go to **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main`, Folder: `/docs` → Save**. No Actions artifacts, no backend, no sleeping app.

## Project structure
```text
projects/campus-voice/
  web/        # static dashboard (Vite + React)
  pipeline/   # (planned) Python pipeline for dataset-based sentiment/topic analysis
```

## Notes
- This MVP uses a simple rule-based browser analyzer for sentiment/keywords/urgency (no API keys or backend).
- `pipeline/` is reserved for a Python ML pipeline (Hugging Face/scikit-learn) to generate analyzed datasets.
