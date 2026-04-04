# TutorFlow

TutorFlow is a mobile-first tutoring application with a React frontend and a Flask backend that persists all data in local JSON files.

## Project structure

- `frontend/` contains the Vite React client.
- `backend/` contains the Flask API, route modules, JSON models, and file-based data store.

## Run locally

### Backend

1. `cd backend`
2. `python -m venv .venv`
3. `.venv\Scripts\activate`
4. `pip install -r requirements.txt`
5. `python app.py`

The API runs at `http://localhost:5000`.

### Frontend

1. `cd frontend`
2. `npm install`
3. `npm run dev`

The frontend runs at `http://localhost:5173` and proxies API requests to the backend.