# Kerala Best Places — Mobile Travel App

## Overview
A curated mobile travel guide showcasing the most beautiful destinations in Kerala, India. Editorial magazine-style design with immersive photography and hand-written descriptions.

## Target Users
Travelers planning a trip to Kerala; anyone curious to discover "God's Own Country".

## Core Features
- **Explore feed**: hero-featured destination + horizontally scrollable category chips (All / Hill Stations / Backwaters / Beaches / Heritage / Wildlife / Spiritual) + curated list of destinations.
- **Destination detail**: full-bleed hero, about, highlights, gallery, numbered "things to do", how to reach, best time to visit, sticky "Save to Journey" action.
- **Search**: debounced case-insensitive search across name/tagline/description/region + Trending chips.
- **Favorites / Saved**: gallery of bookmarked destinations backed by AsyncStorage; empty state with CTA.
- **Bottom tab navigation**: Explore · Search · Saved.

## Data
12 curated destinations (Munnar, Alleppey, Kochi, Varkala, Wayanad, Thekkady, Kovalam, Kumarakom, Guruvayur, Athirapally, Thrissur, Bekal) auto-seeded on backend startup with real Unsplash/Pexels imagery. 6 categories with dynamic counts.

## Tech Stack
- **Backend**: FastAPI + Motor (MongoDB) — endpoints under `/api`.
- **Frontend**: Expo Router (file-based) + React Native + expo-image + expo-linear-gradient + AsyncStorage.
- **Design**: "Editorial LIGHT" — cream surfaces (#FAF9F6), monsoon green brand (#325240), spice accent (#B26A42), Georgia/serif display, sharp-edged cards, generous magazine margins.

## API Endpoints
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/` | Health |
| GET | `/api/categories` | List categories |
| GET | `/api/destinations?category=&q=` | List / filter / search |
| GET | `/api/destinations/{id}` | Detail |
| GET | `/api/featured` | Top-4 by rating |

## No Auth
Browse-only. Favorites are device-local (AsyncStorage).

## Future Enhancements
- AI trip-planner ("Plan me a 5-day Kerala itinerary")
- Interactive map view (`react-native-maps`)
- User accounts & cross-device sync
- Editorial articles / stories
- Booking integration (hotels, houseboats)
