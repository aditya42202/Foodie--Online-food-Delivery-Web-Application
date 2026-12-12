# Foodie

Foodie is the existing React/Vite food-ordering interface with a separate FastAPI backend. The backend uses PostgreSQL, SQLAlchemy, Pydantic, Alembic, password hashing, JWT access tokens, and refresh-token cookies. No production/sample records are seeded; an empty database produces empty catalog and dashboard results.

## Requirements

- Node.js and npm
- Python 3.11 or newer
- PostgreSQL

## Configure PostgreSQL and the backend

Create a PostgreSQL database and user, then configure the backend:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.development.example .env.development
$env:ENV_FILE=".env.development"
```

Edit `backend/.env.development` and set `DATABASE_URL` to the PostgreSQL connection string and `JWT_SECRET_KEY` to a long, unique secret. Keep environment files private. `UPLOAD_DIR=uploads` stores development uploads in `backend/uploads`. `CORS_ORIGINS` includes the production Vercel origin and local frontend origins on ports 5173 and 5174 (`localhost` and `127.0.0.1`); update it if the frontend uses a different origin.

For separate environment files:

```powershell
Copy-Item .env.development.example .env.development
Copy-Item .env.production.example .env.production
$env:ENV_FILE=".env.development"  # development
$env:ENV_FILE=".env.production"   # production
```

The repository-root `render.yaml` defines the existing `foodie-ldmk` web service: root directory `backend`, build command `pip install -r requirements.txt`, pre-deploy migration `alembic upgrade head`, and start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Connect/sync this Blueprint with the existing Render service rather than creating a second API. Set `DATABASE_URL` to the Render PostgreSQL **Internal Database URL** and `JWT_SECRET_KEY` to a long, unique secret in the Render dashboard; neither value belongs in source control. The settings accept Render's `postgres://`/`postgresql://` URL schemes and select the installed psycopg 3 driver. `render.yaml` also sets `ENVIRONMENT=production`, `API_PREFIX=/api/v1`, the Vercel CORS origins, `REFRESH_COOKIE_SECURE=true`, `REFRESH_COOKIE_SAMESITE=none`, and `UPLOAD_DIR=/tmp/foodie/uploads`. `SameSite=None` and `Secure` are both required for the refresh cookie because Vercel and Render are different sites. Pre-deploy commands require a Render instance plan that supports them; on a free instance, run `alembic upgrade head` from the Render Shell before starting the API. Render's `/tmp` storage is ephemeral; use persistent or object storage if uploaded images must survive restarts or redeploys.

Apply database migrations and start the API locally:

```powershell
alembic upgrade head
uvicorn app.main:app --reload
```

The local API is available at `http://localhost:8000`; OpenAPI documentation is at `http://localhost:8000/docs`. The browser frontend route `/restaurants` is served by Vercel's SPA rewrite; API catalog routes, including restaurant listing, use the `/api/v1` prefix.

## Configure and run the frontend

From the project root:

```powershell
cd frontend
npm install
```

For Vercel, set the project root directory to `frontend`, the build command to `npm run build`, the output directory to `dist`, and the environment variable `VITE_API_BASE_URL` to `https://foodie-ldmk.onrender.com/api/v1` for every deployed environment. Vite embeds this value at build time, so redeploy after changing it. The application defaults to this production API URL if the variable is omitted. For local development, set `VITE_API_BASE_URL` in an untracked `frontend/.env.local` file:

```text
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

Then start the frontend from `frontend`:

```powershell
npm run dev
```

Production build from `frontend`:

```powershell
npm run build
```

## Implemented API areas

- Registration, login, logout, refresh, profile updates, password change, and role-protected endpoints.
- Database-backed restaurant/product/category browsing and owner product/restaurant management, including product image upload.
- User-scoped addresses, cart, coupons, wishlist, orders, cancellation, status history, invoice HTML, reviews, and notifications.
- Admin dashboard queries, user/restaurant management, coupon management, and role-scoped restaurant and delivery operations.
- Razorpay server endpoints that require provider credentials; the checkout UI currently offers cash on delivery only.

All business data is read from PostgreSQL. There are no automatic demo accounts, catalog seed records, fake API fallbacks, or simulated payment successes.

## Configuration and known gaps

- A running PostgreSQL service, database, and valid credentials are required. No real PostgreSQL connection or migration application has been verified in this environment.
- Razorpay credentials and webhook configuration are not provided. Online payment is not available in the checkout UI; no payment success is simulated.
- Image upload uses the configured local upload directory. A production deployment still needs an appropriate persistent/shared storage and serving strategy.
- Password reset email, support ticketing, profile-photo upload, and production deployment hardening/operations are not configured.
- The database/API schema includes a wider set of restaurant-owner and delivery operations than the current UI exposes. Do not treat every requested dashboard workflow as complete.
- No production dataset is included. Register accounts and use authorized API/dashboard workflows to add real records.

## Tests

Backend tests use an isolated in-memory SQLite database, not production data or a live PostgreSQL server. From `backend`:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

The frontend production build is checked with `npm run build` from `frontend`.
