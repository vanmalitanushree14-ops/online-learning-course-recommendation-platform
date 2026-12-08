# Online Learning & Course Recommendation Platform

A full-stack LMS starter built around the requirements in the supplied project brief.

## Included
- Next.js + Tailwind web application
- NestJS REST API with JWT authentication and role-aware routes
- Prisma + PostgreSQL data model and seed data
- FastAPI recommendation service: TF-IDF content similarity, interaction-based recommendations, and skill-gap suggestions
- Docker Compose for PostgreSQL, Redis, Meilisearch, API, recommender, and web
- Course catalog/search, course detail, enrollment, wishlist, lesson progress, quizzes, ratings, and analytics endpoints/UI

## Run with Docker (recommended)
1. Install Docker Desktop and start it.
2. Copy `.env.example` to `.env`.
3. From this folder run:

   ```bash
   docker compose up --build
   ```

4. Open:
   - Web: http://localhost:3000
   - LMS API: http://localhost:3001/api
   - Recommender API docs: http://localhost:8000/docs
   - Meilisearch: http://localhost:7700

The API container runs Prisma migrations and seed data before starting. Demo login:
- Student: `student@example.com` / `Student123!`
- Instructor: `instructor@example.com` / `Instructor123!`
- Admin: `admin@example.com` / `Admin123!`

## Run without Docker (advanced)
- PostgreSQL, Redis, and Meilisearch must be running.
- Configure `apps/api/.env` using `apps/api/.env.example`.
- In `apps/api`: `npm install`, `npx prisma migrate dev --name init`, `npx prisma db seed`, `npm run start:dev`
- In `apps/reco`: create a Python virtual environment, `pip install -r requirements.txt`, then `uvicorn app:app --reload --port 8000`
- In `apps/web`: `npm install`, then `npm run dev`

## Notes
- This is a runnable academic/demo implementation. Change all secrets before public deployment.
- Course video playback uses public sample video URLs; replace them with videos you own or are licensed to use.
- The recommender uses a hybrid baseline: TF-IDF similarity plus user interaction co-occurrence/popularity. It is not a trained deep-learning model.
- Certificates are generated as downloadable HTML certificate documents in the web app; a production deployment should add signed PDF generation and verification.
