from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")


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


class Category(BaseModel):
    id: str
    name: str
    image: str
    count: int = 0


# ---------- Seed Data (Curated Kerala destinations) ----------
CATEGORIES = [
    {"id": "hill-stations", "name": "Hill Stations", "image": "https://images.pexels.com/photos/13431339/pexels-photo-13431339.jpeg"},
    {"id": "backwaters", "name": "Backwaters", "image": "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944"},
    {"id": "beaches", "name": "Beaches", "image": "https://images.unsplash.com/photo-1672060519409-8b4f23f52297"},
    {"id": "heritage", "name": "Heritage", "image": "https://images.unsplash.com/photo-1590123732197-e7079d2ceb89"},
    {"id": "wildlife", "name": "Wildlife", "image": "https://images.unsplash.com/photo-1558971499-9b0683596aa2"},
    {"id": "spiritual", "name": "Spiritual", "image": "https://images.unsplash.com/photo-1621996659490-3275b4d0d951"},
]

DESTINATIONS = [
    {
        "id": "munnar",
        "name": "Munnar",
        "tagline": "The Kashmir of South India",
        "category": "hill-stations",
        "region": "Idukki District",
        "description": "Nestled 1,600 meters above sea level in the Western Ghats, Munnar is a breathtaking hill station famous for its endless emerald tea plantations, mist-wrapped valleys, and cool climate year round. Once the favored summer resort of the British Raj in South India, Munnar today offers travelers a serene escape through rolling hills carpeted in tea, spice gardens, and cascading waterfalls.",
        "best_time": "September to March",
        "duration": "2-3 days",
        "hero_image": "https://images.unsplash.com/photo-1627370778723-4d26700cd972",
        "gallery": [
            "https://images.unsplash.com/photo-1580889272861-dc2dbea4cfe4",
            "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944",
            "https://images.pexels.com/photos/13431339/pexels-photo-13431339.jpeg",
        ],
        "highlights": ["Tea Gardens", "Eravikulam National Park", "Mattupetty Dam", "Top Station Viewpoint"],
        "things_to_do": [
            "Walk through the vast Kolukkumalai tea estates at sunrise",
            "Spot the endangered Nilgiri Tahr at Eravikulam National Park",
            "Ride a boat on the tranquil Mattupetty Dam",
            "Visit the Tata Tea Museum and taste fresh brews",
            "Trek to Anamudi, the highest peak in South India",
        ],
        "how_to_reach": "Nearest airport: Cochin International Airport (110 km). Nearest railway: Aluva (108 km). Well connected by road via KSRTC and taxis.",
        "rating": 4.8,
    },
    {
        "id": "alleppey",
        "name": "Alleppey",
        "tagline": "Venice of the East",
        "category": "backwaters",
        "region": "Alappuzha District",
        "description": "Alleppey, officially Alappuzha, is famed worldwide for its intricate network of palm-fringed canals, lagoons and lakes stretching along the Arabian Sea. Drifting through this labyrinth on a traditional kettuvallam houseboat is one of the quintessential Kerala experiences—slow, poetic, and utterly unforgettable.",
        "best_time": "November to February",
        "duration": "1-2 days",
        "hero_image": "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944",
        "gallery": [
            "https://images.unsplash.com/photo-1590123732197-e7079d2ceb89",
            "https://images.unsplash.com/photo-1627370778723-4d26700cd972",
        ],
        "highlights": ["Houseboat Cruise", "Vembanad Lake", "Alleppey Beach", "Snake Boat Races"],
        "things_to_do": [
            "Overnight cruise on a traditional kettuvallam houseboat",
            "Watch the sunset from Alleppey Beach pier",
            "Witness the Nehru Trophy Snake Boat Race in August",
            "Explore Kumarakom Bird Sanctuary nearby",
            "Sample authentic Kerala fish curry on board",
        ],
        "how_to_reach": "Nearest airport: Cochin (78 km). Alleppey has its own railway station well connected across India.",
        "rating": 4.9,
    },
    {
        "id": "kochi",
        "name": "Kochi",
        "tagline": "Queen of the Arabian Sea",
        "category": "heritage",
        "region": "Ernakulam District",
        "description": "Kochi is a fascinating tapestry of colonial history, ancient spice trade legacy, and vibrant contemporary culture. Fort Kochi's cobbled streets whisper stories of the Portuguese, Dutch, and British, while iconic Chinese fishing nets still dip into the harbor at sunset — an unbroken tradition of nearly 600 years.",
        "best_time": "October to March",
        "duration": "2 days",
        "hero_image": "https://images.unsplash.com/photo-1590123732197-e7079d2ceb89",
        "gallery": [
            "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944",
            "https://images.unsplash.com/photo-1672060519409-8b4f23f52297",
        ],
        "highlights": ["Chinese Fishing Nets", "Fort Kochi", "Mattancherry Palace", "Jew Town"],
        "things_to_do": [
            "Watch Chinese fishing nets in action at Fort Kochi",
            "Stroll the antique-lined lanes of Jew Town",
            "Attend a mesmerizing Kathakali performance",
            "Visit the 16th-century Paradesi Synagogue",
            "Explore the Kochi-Muziris Biennale (if in season)",
        ],
        "how_to_reach": "Cochin International Airport (30 km) and Ernakulam Junction railway station make Kochi the most accessible gateway to Kerala.",
        "rating": 4.7,
    },
    {
        "id": "varkala",
        "name": "Varkala",
        "tagline": "Cliffs by the Arabian Sea",
        "category": "beaches",
        "region": "Thiruvananthapuram District",
        "description": "Varkala is a rare geographical wonder — the only place in southern Kerala where dramatic red laterite cliffs rise above the golden shores of the Arabian Sea. Its Papanasam beach is believed to wash away sins, while the cliff-top promenade is dotted with cafés serving fresh seafood and offering sweeping ocean views.",
        "best_time": "October to March",
        "duration": "2 days",
        "hero_image": "https://images.unsplash.com/photo-1672060519409-8b4f23f52297",
        "gallery": [
            "https://images.unsplash.com/photo-1627370778723-4d26700cd972",
            "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944",
        ],
        "highlights": ["North Cliff", "Papanasam Beach", "Janardhana Swamy Temple", "Kappil Lake"],
        "things_to_do": [
            "Watch sunset from the north cliff promenade",
            "Learn to surf at Varkala's gentle waves",
            "Take a traditional Ayurvedic massage",
            "Boat ride on the tranquil Kappil backwaters",
            "Visit the 2,000-year-old Janardhana Swamy Temple",
        ],
        "how_to_reach": "Trivandrum International Airport (50 km). Varkala Sivagiri railway station is walking distance from the cliff.",
        "rating": 4.6,
    },
    {
        "id": "wayanad",
        "name": "Wayanad",
        "tagline": "Land of Paddy Fields",
        "category": "hill-stations",
        "region": "Wayanad District",
        "description": "Tucked away in the northeastern corner of Kerala, Wayanad is a plateau of misty mountains, spice plantations, ancient caves, and dense wildlife-rich forests. It remains gloriously off the beaten path — perfect for those craving adventure, tribal culture, and raw, unspoiled nature.",
        "best_time": "October to May",
        "duration": "3 days",
        "hero_image": "https://images.pexels.com/photos/13431339/pexels-photo-13431339.jpeg",
        "gallery": [
            "https://images.unsplash.com/photo-1558971499-9b0683596aa2",
            "https://images.unsplash.com/photo-1627370778723-4d26700cd972",
        ],
        "highlights": ["Edakkal Caves", "Chembra Peak", "Banasura Sagar Dam", "Soochipara Falls"],
        "things_to_do": [
            "Trek to Chembra Peak's heart-shaped lake",
            "Explore 6,000-year-old petroglyphs at Edakkal Caves",
            "Bamboo rafting at Banasura Sagar",
            "Wildlife safari in Muthanga Sanctuary",
            "Visit the tribal heritage museum",
        ],
        "how_to_reach": "Nearest airport: Calicut (95 km). Well-connected by road; nearest railway station is Kozhikode.",
        "rating": 4.7,
    },
    {
        "id": "thekkady",
        "name": "Thekkady",
        "tagline": "Kingdom of Elephants",
        "category": "wildlife",
        "region": "Idukki District",
        "description": "Home to the famed Periyar Tiger Reserve, Thekkady is where thick evergreen jungles meet a shimmering man-made lake. Boat cruises glide past herds of wild elephants bathing at the water's edge, while spice-scented trails lead through cardamom and pepper plantations.",
        "best_time": "October to February",
        "duration": "2 days",
        "hero_image": "https://images.unsplash.com/photo-1558971499-9b0683596aa2",
        "gallery": [
            "https://images.unsplash.com/photo-1627370778723-4d26700cd972",
            "https://images.pexels.com/photos/13431339/pexels-photo-13431339.jpeg",
        ],
        "highlights": ["Periyar Tiger Reserve", "Spice Plantations", "Bamboo Rafting", "Kathakali Shows"],
        "things_to_do": [
            "Boat safari on Periyar Lake to spot wild elephants",
            "Guided jungle walk with tribal trackers",
            "Bamboo rafting through pristine forest streams",
            "Tour aromatic cardamom and pepper plantations",
            "Watch a Kalaripayattu martial arts performance",
        ],
        "how_to_reach": "Nearest airport: Madurai (140 km) or Cochin (200 km). Nearest station: Kottayam (114 km).",
        "rating": 4.6,
    },
    {
        "id": "kovalam",
        "name": "Kovalam",
        "tagline": "Paradise of the South",
        "category": "beaches",
        "region": "Thiruvananthapuram District",
        "description": "Kovalam's crescent-shaped beaches have drawn travelers, hippies, and healers since the 1970s. Lighthouse Beach, Hawa Beach, and Samudra Beach curve gracefully along the coast, offering everything from surf-lessons and yoga retreats to fresh-catch seafood grilled beachside at sunset.",
        "best_time": "September to March",
        "duration": "2 days",
        "hero_image": "https://images.unsplash.com/photo-1621996659490-3275b4d0d951",
        "gallery": [
            "https://images.unsplash.com/photo-1672060519409-8b4f23f52297",
            "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944",
        ],
        "highlights": ["Lighthouse Beach", "Hawa Beach", "Ayurvedic Retreats", "Catamaran Rides"],
        "things_to_do": [
            "Climb Vizhinjam Lighthouse for panoramic views",
            "Try Kerala's signature Ayurvedic wellness treatments",
            "Surf lessons at Lighthouse Beach",
            "Sunset catamaran ride with local fishermen",
            "Feast on fresh grilled tiger prawns",
        ],
        "how_to_reach": "Trivandrum International Airport (15 km) is the closest. Trivandrum Central railway station is 16 km away.",
        "rating": 4.5,
    },
    {
        "id": "kumarakom",
        "name": "Kumarakom",
        "tagline": "A Cluster of Little Islands",
        "category": "backwaters",
        "region": "Kottayam District",
        "description": "Set on the shores of Vembanad Lake — Kerala's largest — Kumarakom is a labyrinth of tiny islands blanketed in mangrove forests, paddy fields, and coconut groves. Its bird sanctuary hosts migratory Siberian storks in winter, and luxury lakeside resorts make it a favorite honeymoon retreat.",
        "best_time": "November to February",
        "duration": "2 days",
        "hero_image": "https://images.unsplash.com/photo-1590123732197-e7079d2ceb89",
        "gallery": [
            "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944",
            "https://images.unsplash.com/photo-1558971499-9b0683596aa2",
        ],
        "highlights": ["Vembanad Lake", "Bird Sanctuary", "Houseboats", "Aruvikkuzhi Waterfalls"],
        "things_to_do": [
            "Sunrise birdwatching at Kumarakom Bird Sanctuary",
            "Sunset houseboat cruise on Vembanad Lake",
            "Village tour with canoe rides through the canals",
            "Ayurvedic spa treatments at lakeside resorts",
            "Try authentic karimeen pollichathu (pearl spot fish)",
        ],
        "how_to_reach": "Nearest airport: Cochin (85 km). Nearest railway: Kottayam (16 km).",
        "rating": 4.7,
    },
    {
        "id": "guruvayur",
        "name": "Guruvayur",
        "tagline": "Sacred Abode of Krishna",
        "category": "spiritual",
        "region": "Thrissur District",
        "description": "One of India's most revered Vaishnavite pilgrimage centers, Guruvayur Sri Krishna Temple draws millions of devotees to its 5,000-year-old sanctum. The temple's traditional rituals, elephant sanctuary at nearby Punnathur Kotta, and vibrant festival calendar make it a deeply spiritual and cultural experience.",
        "best_time": "October to March",
        "duration": "1 day",
        "hero_image": "https://images.unsplash.com/photo-1621996659490-3275b4d0d951",
        "gallery": [
            "https://images.unsplash.com/photo-1590123732197-e7079d2ceb89",
            "https://images.unsplash.com/photo-1558971499-9b0683596aa2",
        ],
        "highlights": ["Sri Krishna Temple", "Punnathur Kotta Elephant Sanctuary", "Mammiyoor Temple", "Chowallur Temple"],
        "things_to_do": [
            "Attend the pre-dawn Nirmalyam ritual at the main temple",
            "Meet the sacred elephants at Punnathur Kotta",
            "Witness the annual Ulsavam temple festival",
            "Enjoy a traditional Sadya feast on banana leaves",
            "Explore surrounding smaller ancient temples",
        ],
        "how_to_reach": "Nearest airport: Cochin (80 km). Guruvayur has its own railway station.",
        "rating": 4.6,
    },
    {
        "id": "athirapally",
        "name": "Athirapally Falls",
        "tagline": "Niagara of India",
        "category": "wildlife",
        "region": "Thrissur District",
        "description": "Cascading 80 feet down through the Sholayar forests, Athirapally is Kerala's largest and most breathtaking waterfall. Made famous by countless films, its roaring waters and surrounding rainforest teem with endangered Great Hornbills and are a paradise for photographers and nature-lovers.",
        "best_time": "June to September (monsoon)",
        "duration": "1 day",
        "hero_image": "https://images.unsplash.com/photo-1627370778723-4d26700cd972",
        "gallery": [
            "https://images.unsplash.com/photo-1558971499-9b0683596aa2",
            "https://images.pexels.com/photos/13431339/pexels-photo-13431339.jpeg",
        ],
        "highlights": ["Main Waterfall", "Vazhachal Falls", "Sholayar Forest", "Charpa Falls"],
        "things_to_do": [
            "Trek down to the base of the thundering falls",
            "Spot Great Hornbills in the Sholayar rainforest",
            "Visit the nearby Vazhachal and Charpa waterfalls",
            "Photograph misty mornings during monsoon",
            "Picnic on the rocky riverbanks",
        ],
        "how_to_reach": "Nearest airport: Cochin (55 km). Nearest railway: Chalakudy (30 km).",
        "rating": 4.8,
    },
    {
        "id": "thrissur",
        "name": "Thrissur",
        "tagline": "Cultural Capital of Kerala",
        "category": "heritage",
        "region": "Thrissur District",
        "description": "Thrissur is where Kerala's soul beats loudest — home to the magnificent Thrissur Pooram festival, considered Asia's grandest temple pageantry with caparisoned elephants, thunderous drums, and dazzling fireworks. It's also the seat of Kerala's classical arts, music, and literary academies.",
        "best_time": "October to March (Pooram in April/May)",
        "duration": "1-2 days",
        "hero_image": "https://images.unsplash.com/photo-1590123732197-e7079d2ceb89",
        "gallery": [
            "https://images.unsplash.com/photo-1621996659490-3275b4d0d951",
            "https://images.unsplash.com/photo-1558971499-9b0683596aa2",
        ],
        "highlights": ["Vadakkunnathan Temple", "Thrissur Pooram", "Kerala Kalamandalam", "Sakthan Thampuran Palace"],
        "things_to_do": [
            "Witness the spectacular Thrissur Pooram festival",
            "Explore Vadakkunnathan Temple (UNESCO listed)",
            "Watch a Koodiyattam or Kathakali performance",
            "Tour Kerala Kalamandalam performing arts institute",
            "Visit the archaeological museum",
        ],
        "how_to_reach": "Nearest airport: Cochin (55 km). Thrissur is a major railway junction.",
        "rating": 4.5,
    },
    {
        "id": "bekal",
        "name": "Bekal",
        "tagline": "The Coastal Fort",
        "category": "heritage",
        "region": "Kasaragod District",
        "description": "Kerala's largest and best-preserved fort, Bekal juts out into the Arabian Sea offering commanding views of the coastline. Its keyhole-shaped bastion, secret tunnels, and quiet, palm-lined beaches make it one of the most cinematic yet under-visited destinations in Kerala.",
        "best_time": "October to February",
        "duration": "1-2 days",
        "hero_image": "https://images.unsplash.com/photo-1590123732197-e7079d2ceb89",
        "gallery": [
            "https://images.unsplash.com/photo-1672060519409-8b4f23f52297",
            "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944",
        ],
        "highlights": ["Bekal Fort", "Bekal Beach", "Nileshwaram Backwaters", "Kappil Beach"],
        "things_to_do": [
            "Explore the 300-year-old Bekal Fort at sunset",
            "Relax on the pristine Bekal Beach",
            "Cruise through the Nileshwaram backwaters",
            "Watch Theyyam ritual dance performances",
            "Try authentic North Malabar cuisine",
        ],
        "how_to_reach": "Nearest airport: Mangalore (65 km). Kanhangad railway station (12 km) is the closest.",
        "rating": 4.6,
    },
]


# ---------- Startup: Seed data ----------
async def seed_data():
    dest_col = db.destinations
    cat_col = db.categories

    existing = await dest_col.count_documents({})
    if existing == 0:
        await dest_col.insert_many([d.copy() for d in DESTINATIONS])
        logger.info(f"Seeded {len(DESTINATIONS)} destinations.")

    existing_cat = await cat_col.count_documents({})
    if existing_cat == 0:
        # count destinations per category
        cats = []
        for c in CATEGORIES:
            count = sum(1 for d in DESTINATIONS if d["category"] == c["id"])
            cats.append({**c, "count": count})
        await cat_col.insert_many([c.copy() for c in cats])
        logger.info(f"Seeded {len(cats)} categories.")


# ---------- Routes ----------
@api_router.get("/")
async def root():
    return {"message": "Kerala Best Places API", "status": "ok"}


@api_router.get("/destinations", response_model=List[Destination])
async def list_destinations(category: Optional[str] = None, q: Optional[str] = None):
    query: dict = {}
    if category and category != "all":
        query["category"] = category
    if q:
        query["$or"] = [
            {"name": {"$regex": q, "$options": "i"}},
            {"tagline": {"$regex": q, "$options": "i"}},
            {"description": {"$regex": q, "$options": "i"}},
            {"region": {"$regex": q, "$options": "i"}},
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
    # Top 4 by rating
    docs = await db.destinations.find({}, {"_id": 0}).sort("rating", -1).limit(4).to_list(4)
    return [Destination(**d) for d in docs]


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def on_startup():
    await seed_data()


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
