# Kerala Best Places — Mobile Travel App

## Overview
Curated mobile travel guide for Kerala with editorial magazine design, AI itinerary planning, interactive map view, booking deep-links, and cross-device sync via Google Sign-in.

## Target Users
Travelers planning a Kerala trip who want a beautiful discovery experience plus an AI concierge.

## Feature Set (v2)

### 1. Discover
- **Explore** feed with featured hero + horizontal category chips (All / Hill Stations / Backwaters / Beaches / Heritage / Wildlife / Spiritual) + curated list.
- **Search** (via header icon on Explore) with debounced results + trending chips.
- **Destination detail**: hero, About, Highlights, Gallery, numbered Things to Do, mini-map with "Open in Maps", **Book a Stay** deep-links (Booking.com, Houseboats, Airbnb, MakeMyTrip), How to Reach, Best Time.

### 2. AI Trip Planner (Plan tab)
- Backed by **Anthropic Claude Sonnet 4.5** via Emergent LLM key.
- Form controls: days (2-14), travelers (1-12), starting city, travel style (Relaxed/Balanced/Adventurous), budget (Budget/Mid-range/Luxury), interest chips.
- Endpoints: `POST /api/itinerary` (non-streaming) + `POST /api/itinerary/stream` (SSE).
- Renders editorial markdown itinerary in-app.

### 3. Interactive Map (Map tab)
- Native iOS/Android: `react-native-maps` with all 12 destination pins tappable → detail screen.
- Web preview: fallback pin list with coordinates (react-native-maps has no web support).
- Every destination has `latitude` / `longitude` in the DB.

### 4. User accounts + cross-device sync (Profile tab)
- **Emergent-managed Google Auth** — one-tap "Continue with Google" (web redirects, mobile uses `expo-web-browser` + `expo-secure-store`).
- Backend endpoints: `POST /api/auth/session`, `GET /api/auth/me`, `POST /api/auth/logout`.
- Server-side favorites: `GET/POST/DELETE /api/favorites`, `POST /api/favorites/sync` to merge local device favorites on first sign-in.
- MongoDB TTL-indexed sessions (7 days).

## Data
12 curated destinations with lat/lng + booking links + gallery + highlights + things_to_do + how_to_reach.
6 categories with dynamic counts.

## Tech Stack
- **Backend**: FastAPI + Motor (MongoDB) + emergentintegrations (Claude Sonnet 4.5) + httpx (Emergent auth session validation).
- **Frontend**: Expo Router + expo-image + expo-linear-gradient + react-native-maps + expo-web-browser + expo-secure-store + AsyncStorage.
- **Design**: "Editorial LIGHT" — cream surfaces (#FAF9F6), monsoon green brand (#325240), spice accent (#B26A42), Georgia/serif display, sharp-edged cards.

## Bottom Navigation
Explore · Plan · Map · Saved · Profile (5 tabs)

## Environment
- `EMERGENT_LLM_KEY` in `/app/backend/.env` (universal key, deducts from user's Emergent balance).
- Emergent Auth uses `https://auth.emergentagent.com/` — no additional keys required.

## Known Limitations
- `react-native-maps` requires a native dev build or Expo Go on device to render the actual map. Web preview shows a pin-list fallback.
- Booking deep-links open external browser (Booking.com / Airbnb / MakeMyTrip search URLs) — no in-app booking flow.

## Future Enhancements
- Save/share generated itineraries per user
- Push notifications for saved-destination weather + best-time reminders (opt-in, requires build)
- Editorial articles + curator picks
- In-app affiliate booking integration for revenue
