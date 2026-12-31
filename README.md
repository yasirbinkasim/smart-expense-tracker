# Expense Hub

MERN expense tracker: JWT cookie auth with refresh rotation, receipt OCR (Gemini), group bill splitting,
FX conversion, budget alerts, PDF/CSV export, runway forecast and an AI advisor.

## Run
```
# terminal 1
cd server && cp .env.example .env   # fill secrets (32+ chars, different from each other)
npm install && npm run dev          # needs MongoDB running

# terminal 2
cd client && npm install && npm run dev
```
Open http://localhost:5173 (use this origin so the Vite proxy keeps cookies same-site).
Without SMTP, reset links print in the server console. Without GEMINI_API_KEY, OCR returns demo data.
