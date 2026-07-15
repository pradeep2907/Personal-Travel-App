from fastapi import FastAPI, APIRouter, HTTPException, Request, Depends
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import re
import time
import logging
from pathlib import Path
from pydantic import BaseModel, Field, field_validator
from typing import List, Optional, AsyncGenerator
import uuid
import json
from datetime import datetime, timezone, timedelta
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO,
                    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ---------- Models ----------
class Destination(BaseModel):
    id: str
    name: str
    tagline: str
    category: str
    region: str
    description: str
    best_time: str
    duration: str
    hero_image: str
    gallery: List[str] = []
    highlights: List[str] = []
    things_to_do: List[str] = []
    how_to_reach: str
    rating: float = 4.7
    latitude: float
    longitude: float
    booking_links: dict = {}


class Category(BaseModel):
    id: str
    name: str
    image: str
    count: int = 0


class ItineraryRequest(BaseModel):
    days: int = Field(default=5, ge=2, le=14)
    interests: List[str] = Field(default_factory=list, max_length=10)
    travel_style: str = Field(default="balanced")
    budget: str = Field(default="mid-range")
    starting_city: str = Field(default="Kochi", min_length=1, max_length=60)
    travelers: int = Field(default=2, ge=1, le=20)

    @field_validator("travel_style")
    @classmethod
    def _style(cls, v: str) -> str:
        if v not in {"relaxed", "balanced", "adventurous"}:
            raise ValueError("invalid travel_style")
        return v

    @field_validator("budget")
    @classmethod
    def _budget(cls, v: str) -> str:
        if v not in {"budget", "mid-range", "luxury"}:
            raise ValueError("invalid budget")
        return v

    @field_validator("interests")
    @classmethod
    def _interests(cls, v: List[str]) -> List[str]:
        clean = []
        for item in v[:10]:
            if isinstance(item, str) and 1 <= len(item) <= 40:
                clean.append(item.strip())
        return clean


class SessionRequest(BaseModel):
    session_id: str


class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None


class FavoriteRequest(BaseModel):
    destination_id: str


# ---------- Seed Data ----------
CATEGORIES = [
    {"id": "hill-stations", "name": "Hill Stations", "image": "https://images.pexels.com/photos/13431339/pexels-photo-13431339.jpeg"},
    {"id": "backwaters", "name": "Backwaters", "image": "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944"},
    {"id": "beaches", "name": "Beaches", "image": "https://images.unsplash.com/photo-1672060519409-8b4f23f52297"},
    {"id": "heritage", "name": "Heritage", "image": "https://images.unsplash.com/photo-1590123732197-e7079d2ceb89"},
    {"id": "wildlife", "name": "Wildlife", "image": "https://images.unsplash.com/photo-1558971499-9b0683596aa2"},
    {"id": "spiritual", "name": "Spiritual", "image": "https://images.unsplash.com/photo-1621996659490-3275b4d0d951"},
]


def booking_links_for(name: str, region: str) -> dict:
    q = f"{name} Kerala".replace(" ", "+")
    q_full = f"{name} {region} Kerala".replace(" ", "%20")
    return {
        "booking": f"https://www.booking.com/searchresults.html?ss={q}",
        "airbnb": f"https://www.airbnb.com/s/{q}/homes",
        "makemytrip": f"https://www.makemytrip.com/hotels/hotel-listing/?checkin=&checkout=&city={q}",
        "houseboat": f"https://www.google.com/search?q={q_full}+houseboat+booking",
    }


_DESTINATIONS_RAW = [
    {
        "id": "munnar", "name": "Munnar", "tagline": "The Kashmir of South India",
        "category": "hill-stations", "region": "Idukki District",
        "description": "Nestled 1,600 meters above sea level in the Western Ghats, Munnar is a breathtaking hill station famous for its endless emerald tea plantations, mist-wrapped valleys, and cool climate year round. Once the favored summer resort of the British Raj in South India, Munnar today offers travelers a serene escape through rolling hills carpeted in tea, spice gardens, and cascading waterfalls.",
        "best_time": "September to March", "duration": "2-3 days",
        "hero_image": "https://images.unsplash.com/photo-1627370778723-4d26700cd972",
        "gallery": ["https://images.unsplash.com/photo-1580889272861-dc2dbea4cfe4","https://images.unsplash.com/photo-1602216056096-3b40cc0c9944","https://images.pexels.com/photos/13431339/pexels-photo-13431339.jpeg"],
        "highlights": ["Tea Gardens", "Eravikulam National Park", "Mattupetty Dam", "Top Station Viewpoint"],
        "things_to_do": ["Walk through the vast Kolukkumalai tea estates at sunrise","Spot the endangered Nilgiri Tahr at Eravikulam National Park","Ride a boat on the tranquil Mattupetty Dam","Visit the Tata Tea Museum and taste fresh brews","Trek to Anamudi, the highest peak in South India"],
        "how_to_reach": "Nearest airport: Cochin International Airport (110 km). Nearest railway: Aluva (108 km). Well connected by road via KSRTC and taxis.",
        "rating": 4.8, "latitude": 10.0889, "longitude": 77.0595,
    },
    {
        "id": "alleppey", "name": "Alleppey", "tagline": "Venice of the East",
        "category": "backwaters", "region": "Alappuzha District",
        "description": "Alleppey, officially Alappuzha, is famed worldwide for its intricate network of palm-fringed canals, lagoons and lakes stretching along the Arabian Sea. Drifting through this labyrinth on a traditional kettuvallam houseboat is one of the quintessential Kerala experiences—slow, poetic, and utterly unforgettable.",
        "best_time": "November to February", "duration": "1-2 days",
        "hero_image": "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944",
        "gallery": ["https://images.unsplash.com/photo-1590123732197-e7079d2ceb89","https://images.unsplash.com/photo-1627370778723-4d26700cd972"],
        "highlights": ["Houseboat Cruise", "Vembanad Lake", "Alleppey Beach", "Snake Boat Races"],
        "things_to_do": ["Overnight cruise on a traditional kettuvallam houseboat","Watch the sunset from Alleppey Beach pier","Witness the Nehru Trophy Snake Boat Race in August","Explore Kumarakom Bird Sanctuary nearby","Sample authentic Kerala fish curry on board"],
        "how_to_reach": "Nearest airport: Cochin (78 km). Alleppey has its own railway station well connected across India.",
        "rating": 4.9, "latitude": 9.4981, "longitude": 76.3388,
    },
    {
        "id": "kochi", "name": "Kochi", "tagline": "Queen of the Arabian Sea",
        "category": "heritage", "region": "Ernakulam District",
        "description": "Kochi is a fascinating tapestry of colonial history, ancient spice trade legacy, and vibrant contemporary culture. Fort Kochi's cobbled streets whisper stories of the Portuguese, Dutch, and British, while iconic Chinese fishing nets still dip into the harbor at sunset — an unbroken tradition of nearly 600 years.",
        "best_time": "October to March", "duration": "2 days",
        "hero_image": "https://images.unsplash.com/photo-1590123732197-e7079d2ceb89",
        "gallery": ["https://images.unsplash.com/photo-1602216056096-3b40cc0c9944","https://images.unsplash.com/photo-1672060519409-8b4f23f52297"],
        "highlights": ["Chinese Fishing Nets", "Fort Kochi", "Mattancherry Palace", "Jew Town"],
        "things_to_do": ["Watch Chinese fishing nets in action at Fort Kochi","Stroll the antique-lined lanes of Jew Town","Attend a mesmerizing Kathakali performance","Visit the 16th-century Paradesi Synagogue","Explore the Kochi-Muziris Biennale (if in season)"],
        "how_to_reach": "Cochin International Airport (30 km) and Ernakulam Junction railway station make Kochi the most accessible gateway to Kerala.",
        "rating": 4.7, "latitude": 9.9312, "longitude": 76.2673,
    },
    {
        "id": "varkala", "name": "Varkala", "tagline": "Cliffs by the Arabian Sea",
        "category": "beaches", "region": "Thiruvananthapuram District",
        "description": "Varkala is a rare geographical wonder — the only place in southern Kerala where dramatic red laterite cliffs rise above the golden shores of the Arabian Sea. Its Papanasam beach is believed to wash away sins, while the cliff-top promenade is dotted with cafés serving fresh seafood and offering sweeping ocean views.",
        "best_time": "October to March", "duration": "2 days",
        "hero_image": "https://images.unsplash.com/photo-1672060519409-8b4f23f52297",
        "gallery": ["https://images.unsplash.com/photo-1627370778723-4d26700cd972","https://images.unsplash.com/photo-1602216056096-3b40cc0c9944"],
        "highlights": ["North Cliff", "Papanasam Beach", "Janardhana Swamy Temple", "Kappil Lake"],
        "things_to_do": ["Watch sunset from the north cliff promenade","Learn to surf at Varkala's gentle waves","Take a traditional Ayurvedic massage","Boat ride on the tranquil Kappil backwaters","Visit the 2,000-year-old Janardhana Swamy Temple"],
        "how_to_reach": "Trivandrum International Airport (50 km). Varkala Sivagiri railway station is walking distance from the cliff.",
        "rating": 4.6, "latitude": 8.7379, "longitude": 76.7163,
    },
    {
        "id": "wayanad", "name": "Wayanad", "tagline": "Land of Paddy Fields",
        "category": "hill-stations", "region": "Wayanad District",
        "description": "Tucked away in the northeastern corner of Kerala, Wayanad is a plateau of misty mountains, spice plantations, ancient caves, and dense wildlife-rich forests. It remains gloriously off the beaten path — perfect for those craving adventure, tribal culture, and raw, unspoiled nature.",
        "best_time": "October to May", "duration": "3 days",
        "hero_image": "https://images.pexels.com/photos/13431339/pexels-photo-13431339.jpeg",
        "gallery": ["https://images.unsplash.com/photo-1558971499-9b0683596aa2","https://images.unsplash.com/photo-1627370778723-4d26700cd972"],
        "highlights": ["Edakkal Caves", "Chembra Peak", "Banasura Sagar Dam", "Soochipara Falls"],
        "things_to_do": ["Trek to Chembra Peak's heart-shaped lake","Explore 6,000-year-old petroglyphs at Edakkal Caves","Bamboo rafting at Banasura Sagar","Wildlife safari in Muthanga Sanctuary","Visit the tribal heritage museum"],
        "how_to_reach": "Nearest airport: Calicut (95 km). Well-connected by road; nearest railway station is Kozhikode.",
        "rating": 4.7, "latitude": 11.6854, "longitude": 76.1320,
    },
    {
        "id": "thekkady", "name": "Thekkady", "tagline": "Kingdom of Elephants",
        "category": "wildlife", "region": "Idukki District",
        "description": "Home to the famed Periyar Tiger Reserve, Thekkady is where thick evergreen jungles meet a shimmering man-made lake. Boat cruises glide past herds of wild elephants bathing at the water's edge, while spice-scented trails lead through cardamom and pepper plantations.",
        "best_time": "October to February", "duration": "2 days",
        "hero_image": "https://images.unsplash.com/photo-1558971499-9b0683596aa2",
        "gallery": ["https://images.unsplash.com/photo-1627370778723-4d26700cd972","https://images.pexels.com/photos/13431339/pexels-photo-13431339.jpeg"],
        "highlights": ["Periyar Tiger Reserve", "Spice Plantations", "Bamboo Rafting", "Kathakali Shows"],
        "things_to_do": ["Boat safari on Periyar Lake to spot wild elephants","Guided jungle walk with tribal trackers","Bamboo rafting through pristine forest streams","Tour aromatic cardamom and pepper plantations","Watch a Kalaripayattu martial arts performance"],
        "how_to_reach": "Nearest airport: Madurai (140 km) or Cochin (200 km). Nearest station: Kottayam (114 km).",
        "rating": 4.6, "latitude": 9.5931, "longitude": 77.1595,
    },
    {
        "id": "kovalam", "name": "Kovalam", "tagline": "Paradise of the South",
        "category": "beaches", "region": "Thiruvananthapuram District",
        "description": "Kovalam's crescent-shaped beaches have drawn travelers, hippies, and healers since the 1970s. Lighthouse Beach, Hawa Beach, and Samudra Beach curve gracefully along the coast, offering everything from surf-lessons and yoga retreats to fresh-catch seafood grilled beachside at sunset.",
        "best_time": "September to March", "duration": "2 days",
        "hero_image": "https://images.unsplash.com/photo-1621996659490-3275b4d0d951",
        "gallery": ["https://images.unsplash.com/photo-1672060519409-8b4f23f52297","https://images.unsplash.com/photo-1602216056096-3b40cc0c9944"],
        "highlights": ["Lighthouse Beach", "Hawa Beach", "Ayurvedic Retreats", "Catamaran Rides"],
        "things_to_do": ["Climb Vizhinjam Lighthouse for panoramic views","Try Kerala's signature Ayurvedic wellness treatments","Surf lessons at Lighthouse Beach","Sunset catamaran ride with local fishermen","Feast on fresh grilled tiger prawns"],
        "how_to_reach": "Trivandrum International Airport (15 km) is the closest. Trivandrum Central railway station is 16 km away.",
        "rating": 4.5, "latitude": 8.4004, "longitude": 76.9787,
    },
    {
        "id": "kumarakom", "name": "Kumarakom", "tagline": "A Cluster of Little Islands",
        "category": "backwaters", "region": "Kottayam District",
        "description": "Set on the shores of Vembanad Lake — Kerala's largest — Kumarakom is a labyrinth of tiny islands blanketed in mangrove forests, paddy fields, and coconut groves. Its bird sanctuary hosts migratory Siberian storks in winter, and luxury lakeside resorts make it a favorite honeymoon retreat.",
        "best_time": "November to February", "duration": "2 days",
        "hero_image": "https://images.unsplash.com/photo-1590123732197-e7079d2ceb89",
        "gallery": ["https://images.unsplash.com/photo-1602216056096-3b40cc0c9944","https://images.unsplash.com/photo-1558971499-9b0683596aa2"],
        "highlights": ["Vembanad Lake", "Bird Sanctuary", "Houseboats", "Aruvikkuzhi Waterfalls"],
        "things_to_do": ["Sunrise birdwatching at Kumarakom Bird Sanctuary","Sunset houseboat cruise on Vembanad Lake","Village tour with canoe rides through the canals","Ayurvedic spa treatments at lakeside resorts","Try authentic karimeen pollichathu (pearl spot fish)"],
        "how_to_reach": "Nearest airport: Cochin (85 km). Nearest railway: Kottayam (16 km).",
        "rating": 4.7, "latitude": 9.6178, "longitude": 76.4275,
    },
    {
        "id": "guruvayur", "name": "Guruvayur", "tagline": "Sacred Abode of Krishna",
        "category": "spiritual", "region": "Thrissur District",
        "description": "One of India's most revered Vaishnavite pilgrimage centers, Guruvayur Sri Krishna Temple draws millions of devotees to its 5,000-year-old sanctum. The temple's traditional rituals, elephant sanctuary at nearby Punnathur Kotta, and vibrant festival calendar make it a deeply spiritual and cultural experience.",
        "best_time": "October to March", "duration": "1 day",
        "hero_image": "https://images.unsplash.com/photo-1621996659490-3275b4d0d951",
        "gallery": ["https://images.unsplash.com/photo-1590123732197-e7079d2ceb89","https://images.unsplash.com/photo-1558971499-9b0683596aa2"],
        "highlights": ["Sri Krishna Temple", "Punnathur Kotta Elephant Sanctuary", "Mammiyoor Temple", "Chowallur Temple"],
        "things_to_do": ["Attend the pre-dawn Nirmalyam ritual at the main temple","Meet the sacred elephants at Punnathur Kotta","Witness the annual Ulsavam temple festival","Enjoy a traditional Sadya feast on banana leaves","Explore surrounding smaller ancient temples"],
        "how_to_reach": "Nearest airport: Cochin (80 km). Guruvayur has its own railway station.",
        "rating": 4.6, "latitude": 10.5949, "longitude": 76.0413,
    },
    {
        "id": "athirapally", "name": "Athirapally Falls", "tagline": "Niagara of India",
        "category": "wildlife", "region": "Thrissur District",
        "description": "Cascading 80 feet down through the Sholayar forests, Athirapally is Kerala's largest and most breathtaking waterfall. Made famous by countless films, its roaring waters and surrounding rainforest teem with endangered Great Hornbills and are a paradise for photographers and nature-lovers.",
        "best_time": "June to September (monsoon)", "duration": "1 day",
        "hero_image": "https://images.unsplash.com/photo-1627370778723-4d26700cd972",
        "gallery": ["https://images.unsplash.com/photo-1558971499-9b0683596aa2","https://images.pexels.com/photos/13431339/pexels-photo-13431339.jpeg"],
        "highlights": ["Main Waterfall", "Vazhachal Falls", "Sholayar Forest", "Charpa Falls"],
        "things_to_do": ["Trek down to the base of the thundering falls","Spot Great Hornbills in the Sholayar rainforest","Visit the nearby Vazhachal and Charpa waterfalls","Photograph misty mornings during monsoon","Picnic on the rocky riverbanks"],
        "how_to_reach": "Nearest airport: Cochin (55 km). Nearest railway: Chalakudy (30 km).",
        "rating": 4.8, "latitude": 10.2851, "longitude": 76.5687,
    },
    {
        "id": "thrissur", "name": "Thrissur", "tagline": "Cultural Capital of Kerala",
        "category": "heritage", "region": "Thrissur District",
        "description": "Thrissur is where Kerala's soul beats loudest — home to the magnificent Thrissur Pooram festival, considered Asia's grandest temple pageantry with caparisoned elephants, thunderous drums, and dazzling fireworks. It's also the seat of Kerala's classical arts, music, and literary academies.",
        "best_time": "October to March (Pooram in April/May)", "duration": "1-2 days",
        "hero_image": "https://images.unsplash.com/photo-1590123732197-e7079d2ceb89",
        "gallery": ["https://images.unsplash.com/photo-1621996659490-3275b4d0d951","https://images.unsplash.com/photo-1558971499-9b0683596aa2"],
        "highlights": ["Vadakkunnathan Temple", "Thrissur Pooram", "Kerala Kalamandalam", "Sakthan Thampuran Palace"],
        "things_to_do": ["Witness the spectacular Thrissur Pooram festival","Explore Vadakkunnathan Temple (UNESCO listed)","Watch a Koodiyattam or Kathakali performance","Tour Kerala Kalamandalam performing arts institute","Visit the archaeological museum"],
        "how_to_reach": "Nearest airport: Cochin (55 km). Thrissur is a major railway junction.",
        "rating": 4.5, "latitude": 10.5276, "longitude": 76.2144,
    },
    {
        "id": "bekal", "name": "Bekal", "tagline": "The Coastal Fort",
        "category": "heritage", "region": "Kasaragod District",
        "description": "Kerala's largest and best-preserved fort, Bekal juts out into the Arabian Sea offering commanding views of the coastline. Its keyhole-shaped bastion, secret tunnels, and quiet, palm-lined beaches make it one of the most cinematic yet under-visited destinations in Kerala.",
        "best_time": "October to February", "duration": "1-2 days",
        "hero_image": "https://images.unsplash.com/photo-1590123732197-e7079d2ceb89",
        "gallery": ["https://images.unsplash.com/photo-1672060519409-8b4f23f52297","https://images.unsplash.com/photo-1602216056096-3b40cc0c9944"],
        "highlights": ["Bekal Fort", "Bekal Beach", "Nileshwaram Backwaters", "Kappil Beach"],
        "things_to_do": ["Explore the 300-year-old Bekal Fort at sunset","Relax on the pristine Bekal Beach","Cruise through the Nileshwaram backwaters","Watch Theyyam ritual dance performances","Try authentic North Malabar cuisine"],
        "how_to_reach": "Nearest airport: Mangalore (65 km). Kanhangad railway station (12 km) is the closest.",
        "rating": 4.6, "latitude": 12.3910, "longitude": 75.0327,
    },
]

DESTINATIONS = [{**d, "booking_links": booking_links_for(d["name"], d["region"])} for d in _DESTINATIONS_RAW]


# ---------- Startup ----------
async def seed_data():
    dest_col = db.destinations
    cat_col = db.categories

    # Always resync destinations & categories on startup (fresh dev data, cheap on 12 rows)
    await dest_col.delete_many({})
    await dest_col.insert_many([d.copy() for d in DESTINATIONS])
    logger.info(f"Seeded {len(DESTINATIONS)} destinations.")

    await cat_col.delete_many({})
    cats = []
    for c in CATEGORIES:
        count = sum(1 for d in DESTINATIONS if d["category"] == c["id"])
        cats.append({**c, "count": count})
    await cat_col.insert_many([c.copy() for c in cats])
    logger.info(f"Seeded {len(cats)} categories.")

    # Indexes for auth
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.user_sessions.create_index("session_token", unique=True)
    await db.user_sessions.create_index("user_id")
    await db.user_sessions.create_index("expires_at", expireAfterSeconds=0)
    await db.user_favorites.create_index([("user_id", 1), ("destination_id", 1)], unique=True)


# ---------- Auth helper ----------
async def get_current_user(request: Request) -> Optional[dict]:
    """Returns user dict or None (soft-auth). Use `require_user` for protected routes."""
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        return None
    token = auth[7:].strip()
    if not token:
        return None
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        return None
    # Normalize expires_at
    exp = session.get("expires_at")
    if exp and exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp and exp < datetime.now(timezone.utc):
        return None
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    return user


async def require_user(request: Request) -> dict:
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user


# ---------- Simple in-memory rate limiter ----------
# Protects paid/LLM endpoints from abuse. Not a substitute for a real gateway
# limiter, but stops trivial spam and burst attacks within one process.
_rate_bucket: dict = {}


def _rate_limit(key: str, max_per_min: int = 6) -> None:
    now = time.monotonic()
    window = 60.0
    bucket = _rate_bucket.get(key, [])
    # drop old entries
    bucket = [t for t in bucket if now - t < window]
    if len(bucket) >= max_per_min:
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Please try again in a minute.")
    bucket.append(now)
    _rate_bucket[key] = bucket


# ---------- Destinations Routes ----------
@api_router.get("/")
async def root():
    return {"message": "Kerala Best Places API", "status": "ok"}


@api_router.get("/destinations", response_model=List[Destination])
async def list_destinations(category: Optional[str] = None, q: Optional[str] = None):
    query: dict = {}
    if category and category != "all":
        query["category"] = category
    if q:
        # Escape user input to prevent regex/ReDoS injection; cap length.
        safe_q = re.escape(q.strip()[:80])
        query["$or"] = [
            {"name": {"$regex": safe_q, "$options": "i"}},
            {"tagline": {"$regex": safe_q, "$options": "i"}},
            {"description": {"$regex": safe_q, "$options": "i"}},
            {"region": {"$regex": safe_q, "$options": "i"}},
        ]
    docs = await db.destinations.find(query, {"_id": 0}).to_list(500)
    return [Destination(**d) for d in docs]


@api_router.get("/destinations/{destination_id}", response_model=Destination)
async def get_destination(destination_id: str):
    doc = await db.destinations.find_one({"id": destination_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Destination not found")
    return Destination(**doc)


@api_router.get("/categories", response_model=List[Category])
async def list_categories():
    docs = await db.categories.find({}, {"_id": 0}).to_list(50)
    return [Category(**d) for d in docs]


@api_router.get("/featured", response_model=List[Destination])
async def featured_destinations():
    docs = await db.destinations.find({}, {"_id": 0}).sort("rating", -1).limit(4).to_list(4)
    return [Destination(**d) for d in docs]


# ---------- Auth Routes ----------
@api_router.post("/auth/session")
async def create_session(payload: SessionRequest, request: Request):
    """Exchange Emergent session_id for a session_token, upsert user, store session."""
    # Rate limit by client IP to prevent session_id guessing/spam.
    ip = request.client.host if request.client else "unknown"
    _rate_limit(f"auth_session:{ip}", max_per_min=10)
    async with httpx.AsyncClient(timeout=15.0) as h:
        r = await h.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": payload.session_id},
        )
    if r.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid session id")
    data = r.json()
    email = data["email"]
    name = data.get("name", email.split("@")[0])
    picture = data.get("picture")
    session_token = data["session_token"]

    # Upsert user
    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
        await db.users.update_one({"user_id": user_id}, {"$set": {"name": name, "picture": picture}})
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one({
            "user_id": user_id, "email": email, "name": name, "picture": picture,
            "created_at": datetime.now(timezone.utc),
        })

    # Store session
    await db.user_sessions.update_one(
        {"session_token": session_token},
        {"$set": {
            "session_token": session_token,
            "user_id": user_id,
            "created_at": datetime.now(timezone.utc),
            "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
        }},
        upsert=True,
    )

    return {
        "session_token": session_token,
        "user": {"user_id": user_id, "email": email, "name": name, "picture": picture},
    }


@api_router.get("/auth/me", response_model=User)
async def me(request: Request):
    user = await require_user(request)
    return User(user_id=user["user_id"], email=user["email"], name=user["name"], picture=user.get("picture"))


@api_router.post("/auth/logout")
async def logout(request: Request):
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        token = auth[7:].strip()
        await db.user_sessions.delete_one({"session_token": token})
    return {"ok": True}


# ---------- Favorites (per-user) ----------
@api_router.get("/favorites")
async def list_favorites(request: Request):
    user = await require_user(request)
    docs = await db.user_favorites.find({"user_id": user["user_id"]}, {"_id": 0}).to_list(500)
    return {"favorites": [d["destination_id"] for d in docs]}


@api_router.post("/favorites")
async def add_favorite(payload: FavoriteRequest, request: Request):
    user = await require_user(request)
    dest = await db.destinations.find_one({"id": payload.destination_id}, {"_id": 0, "id": 1})
    if not dest:
        raise HTTPException(status_code=404, detail="Destination not found")
    await db.user_favorites.update_one(
        {"user_id": user["user_id"], "destination_id": payload.destination_id},
        {"$set": {
            "user_id": user["user_id"],
            "destination_id": payload.destination_id,
            "created_at": datetime.now(timezone.utc),
        }},
        upsert=True,
    )
    return {"ok": True}


@api_router.delete("/favorites/{destination_id}")
async def remove_favorite(destination_id: str, request: Request):
    user = await require_user(request)
    await db.user_favorites.delete_one({"user_id": user["user_id"], "destination_id": destination_id})
    return {"ok": True}


@api_router.post("/favorites/sync")
async def sync_favorites(payload: dict, request: Request):
    """Merge a list of local favorites into the user's server-side favorites."""
    user = await require_user(request)
    local: List[str] = payload.get("favorites", []) or []
    for d_id in local:
        exists = await db.destinations.find_one({"id": d_id}, {"_id": 0, "id": 1})
        if not exists:
            continue
        await db.user_favorites.update_one(
            {"user_id": user["user_id"], "destination_id": d_id},
            {"$set": {
                "user_id": user["user_id"],
                "destination_id": d_id,
                "created_at": datetime.now(timezone.utc),
            }},
            upsert=True,
        )
    docs = await db.user_favorites.find({"user_id": user["user_id"]}, {"_id": 0}).to_list(500)
    return {"favorites": [d["destination_id"] for d in docs]}


# ---------- AI Itinerary (Claude Sonnet 4.5) ----------
ITINERARY_SYSTEM_PROMPT = """You are an expert Kerala travel curator with deep local knowledge of every district, temple, backwater, hill station, wildlife park and beach across God's Own Country.

You craft warm, editorial, magazine-style multi-day itineraries. Use vivid, sensory language but stay practical.

STRICT OUTPUT FORMAT (use exactly this markdown structure, no preamble):

# {N}-Day Kerala Itinerary
_A short one-line hook that captures the trip._

## Overview
2-3 sentences summarizing the arc of the journey.

## Day 1 · {Destination}
**Morning:** …
**Afternoon:** …
**Evening:** …
**Stay:** short suggestion (1 line)
**Local tip:** one insider tip

(Repeat for each day.)

## Getting Around
2-3 sentences on transport between the destinations you chose.

## Estimated Budget
One line per traveler for the chosen budget tier.

## Packing Tip
One short sentence.

Keep the total under 900 words. Do NOT include images or URLs."""


def _build_user_prompt(req: ItineraryRequest) -> str:
    interests = ", ".join(req.interests) if req.interests else "a balanced mix of nature, culture, and food"
    return (
        f"Plan a {req.days}-day Kerala itinerary starting from {req.starting_city}.\n"
        f"Travelers: {req.travelers}. Travel style: {req.travel_style}. Budget tier: {req.budget}.\n"
        f"Interests: {interests}.\n"
        f"Pick realistic, well-connected Kerala destinations. Prefer 2-3 base towns rather than 5+ moves."
    )


@api_router.post("/itinerary")
async def generate_itinerary(req: ItineraryRequest, request: Request):
    """Itinerary generation using Claude Sonnet 4.5 via Emergent LLM key.

    Requires authentication + per-user rate limit to prevent LLM credit abuse.
    """
    user = await require_user(request)
    _rate_limit(f"itinerary:{user['user_id']}", max_per_min=6)

    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="LLM key not configured")

    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
    except ImportError:
        raise HTTPException(status_code=500, detail="emergentintegrations not installed")

    session_id = f"itinerary-{uuid.uuid4().hex[:12]}"
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=ITINERARY_SYSTEM_PROMPT,
    ).with_model("anthropic", "claude-sonnet-4-5-20250929")

    user_msg = UserMessage(text=_build_user_prompt(req))

    try:
        text = await chat.send_message(user_msg)
    except Exception as e:
        logger.exception("LLM error")
        raise HTTPException(status_code=502, detail=f"LLM error: {str(e)[:200]}")

    return {"itinerary": text, "days": req.days, "session_id": session_id}


@api_router.post("/itinerary/stream")
async def stream_itinerary(req: ItineraryRequest, request: Request):
    """Server-sent-events streaming itinerary via Claude Sonnet 4.5.

    Requires authentication + per-user rate limit to prevent LLM credit abuse.
    """
    user = await require_user(request)
    _rate_limit(f"itinerary_stream:{user['user_id']}", max_per_min=6)

    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="LLM key not configured")

    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone
    except ImportError:
        raise HTTPException(status_code=500, detail="emergentintegrations not installed")

    session_id = f"itinerary-{uuid.uuid4().hex[:12]}"
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=ITINERARY_SYSTEM_PROMPT,
    ).with_model("anthropic", "claude-sonnet-4-5-20250929")

    user_msg = UserMessage(text=_build_user_prompt(req))

    async def event_stream() -> AsyncGenerator[str, None]:
        try:
            async for ev in chat.stream_message(user_msg):
                if isinstance(ev, TextDelta):
                    yield f"data: {json.dumps({'delta': ev.content})}\n\n"
                elif isinstance(ev, StreamDone):
                    yield f"data: {json.dumps({'done': True})}\n\n"
                    break
        except Exception as e:
            logger.exception("stream error")
            yield f"data: {json.dumps({'error': str(e)[:200]})}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no", "Connection": "keep-alive"},
    )


# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    await seed_data()


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
