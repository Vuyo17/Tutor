# TutorFlow Architecture

## Overview

TutorFlow is a local full-stack tutoring platform built as two applications in a single repository:

- `frontend/`: a React 19 + Vite client.
- `backend/`: a Flask API with JSON-file persistence.

The product is organized around a small set of flows:

- authentication and profile state,
- tutor session creation and management,
- student booking and session discovery,
- session chat and notifications,
- live tutoring sessions with a shared whiteboard.

The architecture is intentionally simple. There is no database, no websocket layer, and no server-side session store. The backend persists to JSON files and the frontend talks to it through a thin service layer.

## Repository Layout

```text
Tutor/
├─ frontend/                  # React + Vite client
│  ├─ src/
│  │  ├─ components/          # Reusable UI building blocks
│  │  ├─ hooks/               # Custom hooks such as localStorage state
│  │  ├─ pages/               # Route-level screens
│  │  ├─ services/            # HTTP client wrappers per domain
│  │  ├─ styles/              # Shared + breakpoint CSS
│  │  ├─ App.jsx              # Route tree and auth guards
│  │  └─ main.jsx             # React bootstrap
│  └─ vite.config.js          # Dev server proxy to Flask
├─ backend/                   # Flask API
│  ├─ app.py                  # App bootstrap and blueprint registration
│  ├─ routes/                 # HTTP endpoints per domain
│  ├─ models/                 # Domain logic + JSON persistence helpers
│  ├─ data/                   # Runtime JSON storage
│  └─ tests/                  # Backend tests
├─ README.md
├─ ARCHITECTURE.md
└─ How_TO_WRITE_UI_THAT_DOES_NOT_FEEL_LIKE_AI.md
```

## Frontend Architecture

### Bootstrapping

The frontend starts in `frontend/src/main.jsx`, where React renders the app into the DOM and wraps it with `BrowserRouter`.

`frontend/src/App.jsx` is the main composition root. It owns:

- route registration,
- route guarding,
- theme persistence,
- current user persistence,
- shared shell elements such as the mobile frame and bottom navigation.

### Application State Model

The frontend does not use a global state library. State is split across:

- route-local component state with `useState`,
- lifecycle loading with `useEffect`,
- local persistence through `useLocalStorage`,
- server truth fetched on demand through service functions.

This keeps the codebase lightweight, but it also means most screens are self-contained and coordinate their own loading, error handling, and refresh logic.

### Authentication and Route Guards

`App.jsx` defines two wrapper components:

- `ProtectedRoute`: redirects unauthenticated users to `/login`.
- `PublicRoute`: redirects authenticated users to `/dashboard`.

The currently logged-in user is stored in local storage under `tutorflow-user`. The selected theme is stored under `tutorflow-theme` and mirrored onto `document.documentElement.dataset.theme` so CSS variables can respond to light and dark mode.

### Route Tree

The route tree is deliberately shallow:

- `/login`: sign-in screen.
- `/register`: sign-up screen.
- `/dashboard`: logged-in landing page.
- `/sessions`: session discovery and tutor session management.
- `/sessions/:sessionId`: session detail page.
- `/sessions/:sessionId/chat`: text chat view.
- `/sessions/:sessionId/live`: live tutoring room.

The live room is the most complex route because it coordinates room access, session status polling, whiteboard synchronization, and the session chat panel.

### Pages

`frontend/src/pages/` contains route-level screens:

- `LoginPage.jsx`: submits credentials through the auth service.
- `RegisterPage.jsx`: creates a user account.
- `DashboardPage.jsx`: role-based summary page for tutors and students.
- `SessionsPage.jsx`: tutor session CRUD and student browsing/filtering.
- `SessionDetailsPage.jsx`: session metadata, booking state, and live-room access.
- `ChatPage.jsx`: session-level messaging.
- `LiveSessionPage.jsx`: whiteboard-first live tutoring interface.

### Components

`frontend/src/components/` contains reusable UI units:

- `MobileFrame.jsx`: wraps the whole app in the responsive container used across the product.
- `SessionCard.jsx`: session summary card used in lists.
- `SessionChatPanel.jsx`: message thread and composer for session chat.
- `LiveWhiteboard.jsx`: Excalidraw wrapper with scene synchronization and tutor-only editing.

### Service Layer

`frontend/src/services/` is the client-side API boundary. All domain services call the shared `apiRequest()` function from `api.js`.

`api.js` handles:

- base URL resolution through `VITE_API_BASE_URL` or `http://localhost:5000/api`,
- JSON headers,
- parsing non-2xx responses into thrown `Error` instances.

Domain services are split by backend concern:

- `auth.js`
- `sessions.js`
- `bookings.js`
- `messages.js`
- `notifications.js`
- `reviews.js`
- `users.js`
- `whiteboard.js`

This is a thin service layer rather than a client-side domain model. Each service mostly exposes request functions, leaving orchestration to the pages.

### Live Session Frontend Flow

`LiveSessionPage.jsx` is the route that ties the live tutoring experience together.

Its responsibilities are:

- read `sessionId` from the route,
- load the session and verify the current user is the tutor or booked student,
- poll the live session status,
- fetch and apply whiteboard scene data,
- throttle whiteboard saves when the tutor edits,
- show the slide-over chat panel,
- expose a leave-room action.

The current room design is intentionally minimal:

- the whiteboard occupies the full session room,
- the primary actions are floating icon buttons,
- chat opens from the right as a slide-over panel,
- the chat panel can be closed from its own header.

`LiveWhiteboard.jsx` wraps `@excalidraw/excalidraw`. It normalizes scene data before applying it, tracks the Excalidraw API instance with refs, and avoids feedback loops while applying remote scene updates.

The live whiteboard sync strategy is polling-based:

- room status reload: every 4 seconds,
- student whiteboard refresh: every 250 ms while the session is live,
- tutor whiteboard saves: throttled to 120 ms.

This is simple to reason about and easy to run locally, but it is not true real-time collaboration in the websocket sense.

### Styling System

The styling strategy is CSS-first rather than CSS-in-JS.

Files are split into:

- `src/index.css`: global design tokens and theme variables,
- `src/App.css`: stylesheet entry point that imports the rest,
- `src/styles/common.css`: shared component and layout rules,
- `src/styles/phone.css`: phone-specific behavior,
- `src/styles/ipad.css`: tablet-specific behavior,
- `src/styles/desktop.css`: desktop-specific behavior.

This gives clear separation of concerns across breakpoints while keeping the styling system understandable without extra tooling.

The UI direction intentionally avoids generic gradient-heavy defaults. Shared variables are used for surfaces, borders, text colors, and accent behavior so the product can keep a restrained visual language across screens.

## Backend Architecture

### Bootstrapping

The backend starts in `backend/app.py`.

`create_app()` is responsible for:

- creating the Flask app,
- enabling CORS for the Vite dev server origins,
- initializing the JSON storage files,
- registering all API blueprints under the `/api` prefix,
- exposing a simple `/api/health` endpoint.

Running `python app.py` starts the server on port `5000`.

### Blueprint Layout

The backend is organized around Flask blueprints in `backend/routes/`:

- `auth.py`
- `sessions.py`
- `bookings.py`
- `messages.py`
- `notifications.py`
- `reviews.py`
- `users.py`
- `whiteboard.py`

Each route module does three things:

- parse and validate request data at the HTTP boundary,
- call model-layer functions to do the actual work,
- translate return values or exceptions into JSON responses.

This keeps most business rules out of `app.py` and prevents the HTTP layer from becoming monolithic.

### Model Layer

`backend/models/` contains the persistence and domain logic.

Important modules:

- `storage.py`: data file definitions, initialization, read/write helpers, file locks, and ID generation.
- `users.py`: user creation, lookup, validation, and serialization.
- `sessions.py`: session lifecycle, live-session status, tutor serialization, and participant checks.
- `bookings.py`: booking creation and lookup.
- `messages.py`: message persistence.
- `reviews.py`: review persistence and rating aggregation.
- `whiteboards.py`: whiteboard sanitization and persistence.

The general pattern is:

1. routes validate request shape and actor intent,
2. model functions read JSON collections,
3. model functions update in-memory Python structures,
4. `write_json()` persists the updated collection back to disk.

### Persistence Model

The application uses JSON files under `backend/data/` as its only datastore:

- `users.json`
- `sessions.json`
- `bookings.json`
- `messages.json`
- `reviews.json`
- `session_whiteboards.json`

This is sufficient for local development and demos, but it has important tradeoffs:

- no relational guarantees,
- no query engine,
- no transaction support,
- limited multi-user scalability,
- runtime data changes show up as git diffs unless ignored.

### Storage Safety on Windows

`storage.py` is one of the more important infrastructure modules because it protects the rest of the code from JSON corruption.

It uses:

- per-file `threading.Lock` instances,
- `NamedTemporaryFile` for staged writes,
- `os.fsync()` before replacement,
- `Path.replace()` with retry handling for `PermissionError`.

That retry loop matters on Windows, where transient file replacement issues can otherwise break persistence during rapid writes.

### Session and Access Rules

The session model is centered on a tutor-created session and an optional booking.

Important rules implemented in `models/sessions.py` and the route modules:

- only tutors can create sessions,
- only the tutor who created a session can edit or delete it,
- a live session cannot be meaningfully joined unless there is a booking,
- only the tutor or the booked student is considered a session participant,
- only the tutor can start the live session.

`get_live_session_status()` returns a structured status object used by the frontend to decide whether the room is live, whether the user can start it, and whether the user can join it.

### Whiteboard Backend Flow

The whiteboard API in `routes/whiteboard.py` is participant-aware and tutor-restricted for writes.

The request flow is:

1. resolve the target session,
2. extract the acting `userId`,
3. verify that the actor is a session participant,
4. verify that the live session has started,
5. allow read access to participants,
6. allow write and clear only to the tutor.

`models/whiteboards.py` sanitizes incoming scene payloads before storing them. That prevents arbitrary or noisy Excalidraw app state from being persisted unchanged.

## API and Data Flow

The frontend talks directly to the Flask API over HTTP.

In development:

- Vite serves the frontend on port `5173`,
- Flask serves the API on port `5000`,
- `frontend/vite.config.js` proxies `/api` requests to Flask.

The end-to-end pattern looks like this:

1. a page loads and calls a service function,
2. the service uses `apiRequest()` to hit `/api/...`,
3. the route module validates and delegates to the model layer,
4. the model layer reads or writes JSON files,
5. the backend returns JSON,
6. the page updates its local React state.

This pattern is consistent across auth, sessions, bookings, messages, reviews, and whiteboard interactions.

## Testing and Validation

There is currently one backend test module: `backend/tests/test_auth_api.py`.

It verifies:

- successful registration,
- successful login,
- duplicate registration rejection,
- invalid credential rejection.

The test suite uses a temporary data directory so it does not mutate the normal runtime JSON files.

Frontend validation is currently lightweight and mostly driven by:

- Vite compilation,
- editor diagnostics,
- manual end-to-end use in the browser.

There is no dedicated frontend test suite yet.

## Constraints and Technical Debt

There are several deliberate shortcuts in the current architecture:

- passwords are stored in plaintext,
- auth is client-persisted rather than token-based,
- live collaboration uses polling rather than sockets,
- JSON files double as runtime storage and local development state,
- there is limited automated test coverage outside auth.

These choices keep the project easy to run and easy to inspect, but they should be treated as local-development architecture rather than production architecture.

## How To Extend The Codebase Safely

When adding features, the safest pattern is:

1. add or extend a model-layer function first,
2. expose it through a focused route module,
3. add a matching frontend service function,
4. wire the service into a single page or component,
5. add validation close to the route boundary,
6. preserve the current breakpoint-specific CSS split instead of adding ad hoc responsive rules everywhere.

For live-session changes specifically:

- keep the tutor-versus-student permissions explicit,
- avoid persisting raw third-party editor state without sanitization,
- be careful with polling intervals and save frequency because JSON-file persistence can become noisy quickly,
- verify JSX structure carefully when changing the live room shell because that route carries the most UI complexity.