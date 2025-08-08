Buaiz Leilões - Full deploy package (frontend + backend)

Contents:
- frontend/  (static frontend files)
- backend/   (Node.js server with Postgres + Stripe integration ready)

Quick deploy on Railway:
1. Create a new project on Railway and connect to GitHub (upload this repo) or deploy from ZIP.
2. Add Postgres plugin and copy DATABASE_URL.
3. In Railway project variables, set values from backend/.env.example (replace secrets).
4. Deploy backend (Railway will run `npm install` and `npm start`).

Notes:
- PRECREATE_ADMIN_EMAIL and PRECREATE_ADMIN_PASS will create an admin user on first run.
- Stripe keys are for test mode; replace with your keys for production.
