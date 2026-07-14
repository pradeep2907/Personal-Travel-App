"""Backend API tests for Kerala Travel App."""
import os
import pytest
import requests
from dotenv import load_dotenv

load_dotenv("/app/frontend/.env")
BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/")


@pytest.fixture(scope="module")
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ---- Health ----
def test_health(client):
    r = client.get(f"{BASE_URL}/api/")
    assert r.status_code == 200
    body = r.json()
    assert body.get("status") == "ok"
    assert "Kerala" in body.get("message", "")


# ---- Categories ----
def test_categories_returns_six(client):
    r = client.get(f"{BASE_URL}/api/categories")
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list)
    assert len(data) == 6
    ids = {c["id"] for c in data}
    expected = {"hill-stations", "backwaters", "beaches", "heritage", "wildlife", "spiritual"}
    assert expected.issubset(ids)
    # Each category must have counts
    for c in data:
        assert "count" in c and c["count"] >= 1
        assert "_id" not in c


# ---- Destinations list ----
def test_destinations_list_no_id_leak(client):
    r = client.get(f"{BASE_URL}/api/destinations")
    assert r.status_code == 200
    data = r.json()
    assert len(data) >= 12
    for d in data:
        assert "_id" not in d
        assert d.get("id")
        assert d.get("name")
        assert d.get("hero_image", "").startswith("http")


def test_destinations_filter_by_beaches(client):
    r = client.get(f"{BASE_URL}/api/destinations", params={"category": "beaches"})
    assert r.status_code == 200
    data = r.json()
    assert len(data) >= 1
    assert all(d["category"] == "beaches" for d in data)


def test_destinations_search_munnar(client):
    r = client.get(f"{BASE_URL}/api/destinations", params={"q": "munnar"})
    assert r.status_code == 200
    data = r.json()
    names = [d["name"].lower() for d in data]
    assert any("munnar" in n for n in names)


def test_destinations_search_case_insensitive(client):
    r = client.get(f"{BASE_URL}/api/destinations", params={"q": "MUNNAR"})
    assert r.status_code == 200
    ids = [d["id"] for d in r.json()]
    assert "munnar" in ids


# ---- Destination detail ----
def test_destination_detail_munnar(client):
    r = client.get(f"{BASE_URL}/api/destinations/munnar")
    assert r.status_code == 200
    d = r.json()
    assert d["id"] == "munnar"
    assert d["name"] == "Munnar"
    assert len(d["highlights"]) >= 1
    assert len(d["gallery"]) >= 1
    assert len(d["things_to_do"]) >= 1
    assert d["how_to_reach"]
    assert d["best_time"]
    assert "_id" not in d


def test_destination_detail_not_found(client):
    r = client.get(f"{BASE_URL}/api/destinations/nonexistent")
    assert r.status_code == 404


# ---- Featured ----
def test_featured_returns_four(client):
    r = client.get(f"{BASE_URL}/api/featured")
    assert r.status_code == 200
    data = r.json()
    assert len(data) == 4
    ratings = [d["rating"] for d in data]
    assert ratings == sorted(ratings, reverse=True)
