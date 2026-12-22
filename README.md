# AgriSmart — Smart Crop Recommendation & Soil Nutrient Management

React + Vite frontend and Flask API prototype.

## Features
- Starter crop shortlist using soil type, pH, annual rainfall, season and water availability.
- Whole-field crop matching endpoint accepts location and optional live weather context (current temperature and 7-day rainfall) alongside soil/season/water inputs.
- Fertilizer comparison workflow screens soil-test NPK/pH, crop growth stage, reported plant symptoms and optional 7-day rainfall, then compares lab-formulated, organic and synthetic fertilizer approaches with pros, cons and safe next steps.
- Crop-name search with selected regional names.
- Basic NPK/pH screening with guidance to use verified soil-test interpretations.
- Open-Meteo weather lookup.
- Verified Firebase email/password accounts with password reset and session sign-out.
- Private Firestore farm profiles and farm diary entries with owner-only rules. Each view shows the most recent 250 records.

## Local development
1. Create a Firebase project on the Spark plan, register a Web app, enable Email/Password authentication and a 12-character minimum password policy, and create a Firestore database. Deploy the rules with `npx -y firebase-tools@latest deploy --only firestore:rules --project PROJECT_ID`.
2. Copy `frontend/.env.example` to `frontend/.env.local` and populate it from the Web app configuration.
3. In the backend environment, set `FIREBASE_PROJECT_ID` to that same project ID and `CORS_ORIGINS` to your frontend origin. Run `cd backend && pip install -r requirements.txt && python app.py`.
4. Frontend: `cd frontend && npm install && npm run dev` (Node 22.12+).

On Render, set the frontend VITE_FIREBASE_* variables before building, and the backend project ID and CORS origin before deploying. The browser SDK configuration uses public project identifiers. No service-account private key is needed for token verification or browser-scoped Firestore access. Rate limits use process memory by default on the single-worker free instance; use an external shared limiter store if scaling.

Legacy SQLite farm records and browser-local diary entries were not associated with verified accounts. The new application discontinues access to those old records; restore them only after independently verifying the rightful owner. The old storage is not deleted by this code.

CI builds the frontend, audits dependencies, runs backend security tests and exercises Firestore rules against the emulator.

## Deployment notes
This is an educational prototype, not a validated agronomy advisory. Confirm crop choices and fertilizer decisions with local agricultural experts and current SAU/ICAR recommendations.