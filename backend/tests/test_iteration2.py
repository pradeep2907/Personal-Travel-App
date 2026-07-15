"""Iteration 2 backend tests: itinerary, auth, favorites, geo/booking fields."""
import os
import json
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


# ---------- Destinations: lat/lon + booking_links ----------
def test_destinations_have_geo_and_booking_links(client):
    r = client.get(f"{BASE_URL}/api/destinations")
    assert r.status_code == 200
    data = r.json()
    assert len(data) == 12
    keys = {"booking", "airbnb", "makemytrip", "houseboat"}
    for d in data:
        assert isinstance(d.get("latitude"), (int, float))
        assert isinstance(d.get("longitude"), (int, float))
        # Kerala lat/lon rough sanity
        assert 8.0 <= d["latitude"] <= 13.0
        assert 74.0 <= d["longitude"] <= 78.0
        bl = d.get("booking_links") or {}
        assert keys.issubset(set(bl.keys())), f"missing keys for {d['id']}: {bl.keys()}"
        for k in keys:
            assert isinstance(bl[k], str) and bl[k].startswith("http"), f"{d['id']}.{k} bad url"


def test_seed_counts_persist(client):
    """12 destinations + 6 categories after any restart."""
    r1 = client.get(f"{BASE_URL}/api/destinations")
    r2 = client.get(f"{BASE_URL}/api/categories")
    assert r1.status_code == 200 and r2.status_code == 200
    assert len(r1.json()) == 12
    assert len(r2.json()) == 6


# ---------- Auth 401 paths ----------
def test_auth_me_no_header_returns_401(client):
    r = requests.get(f"{BASE_URL}/api/auth/me")
    assert r.status_code == 401


def test_favorites_get_unauth_401(client):
    r = requests.get(f"{BASE_URL}/api/favorites")
    assert r.status_code == 401


def test_favorites_post_unauth_401(client):
    r = requests.post(
        f"{BASE_URL}/api/favorites",
        json={"destination_id": "munnar"},
        headers={"Content-Type": "application/json"},
    )
    assert r.status_code == 401


def test_auth_session_invalid_session_id_401(client):
    r = client.post(f"{BASE_URL}/api/auth/session", json={"session_id": "INVALID_FAKE"})
    assert r.status_code == 401


def test_auth_me_bogus_bearer_returns_401(client):
    r = requests.get(
        f"{BASE_URL}/api/auth/me",
        headers={"Authorization": "Bearer NOT_A_REAL_TOKEN"},
    )
    assert r.status_code == 401


# ---------- Itinerary (Claude Sonnet 4.5) ----------
@pytest.mark.timeout(60)
def test_itinerary_non_streaming(client):
    payload = {
        "days": 3,
        "interests": ["backwaters", "food"],
        "travel_style": "relaxed",
        "budget": "mid-range",
        "starting_city": "Kochi",
        "travelers": 2,
    }
    r = requests.post(f"{BASE_URL}/api/itinerary", json=payload, timeout=90)
    assert r.status_code == 200, r.text[:500]
    body = r.json()
    assert "itinerary" in body and "days" in body and "session_id" in body
    assert body["days"] == 3
    itin = body["itinerary"].strip()
    assert itin.startswith("# 3-Day Kerala Itinerary"), f"prefix mismatch, got: {itin[:80]!r}"
    for marker in ("Day 1", "Day 2", "Day 3"):
        assert marker in itin, f"missing {marker}"


@pytest.mark.timeout(90)
def test_itinerary_stream(client):
    payload = {
        "days": 2,
        "interests": ["backwaters"],
        "travel_style": "relaxed",
        "budget": "mid-range",
        "starting_city": "Kochi",
        "travelers": 2,
    }
    with requests.post(
        f"{BASE_URL}/api/itinerary/stream",
        json=payload,
        stream=True,
        timeout=90,
    ) as r:
        assert r.status_code == 200
        ctype = r.headers.get("content-type", "")
        assert "text/event-stream" in ctype, f"content-type={ctype!r}"

        deltas = 0
        done_seen = False
        error_seen = None
        for raw_line in r.iter_lines(decode_unicode=True):
            if not raw_line:
                continue
            if not raw_line.startswith("data:"):
                continue
            payload_str = raw_line[len("data:"):].strip()
            try:
                ev = json.loads(payload_str)
            except Exception:
                continue
            if "delta" in ev:
                deltas += 1
            if ev.get("done"):
                done_seen = True
                break
            if "error" in ev:
                error_seen = ev["error"]
                break
        assert error_seen is None, f"stream error: {error_seen}"
        assert deltas >= 3, f"expected multiple TextDelta events, got {deltas}"
        assert done_seen, "no done event received"
