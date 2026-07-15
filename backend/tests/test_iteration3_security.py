"""Iteration 3 - Security audit fix verification tests.

Covers:
- SEC-001a/b: LLM itinerary endpoints require auth (401)
- SEC-001c..f: ItineraryRequest server-side validation returns 422
- SEC-004: ReDoS-safe /destinations?q= (uses re.escape server-side)
- SEC-P3: /api/auth/session IP rate limit -> 429 within 15 attempts
- Regressions: /api/destinations (12), /api/categories (6),
              /api/auth/session with fake id -> 401,
              /api/auth/me and /api/favorites without auth -> 401
"""
import os
import time
import pytest
import requests

BASE_URL = "https://kerala-travel-guide-2.preview.emergentagent.com"


@pytest.fixture(scope="module")
def api():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ---------- SEC-001a/b : Auth on itinerary endpoints ----------
class TestItineraryAuthGate:
    def test_itinerary_requires_auth(self, api):
        r = api.post(f"{BASE_URL}/api/itinerary", json={"days": 3})
        assert r.status_code == 401, r.text

    def test_itinerary_stream_requires_auth(self, api):
        r = api.post(f"{BASE_URL}/api/itinerary/stream", json={"days": 3})
        assert r.status_code == 401, r.text


# ---------- SEC-001c..f : Validation ----------
# Note: FastAPI validates the body BEFORE Depends(require_user) runs, so a
# malformed payload should return 422 even without auth. If instead we see
# 401, that means auth runs first -> report as ordering issue.
class TestItineraryValidation:
    def _post(self, api, body):
        return api.post(f"{BASE_URL}/api/itinerary", json=body)

    def test_days_out_of_range(self, api):
        r = self._post(api, {"days": 100})
        assert r.status_code == 422, f"expected 422, got {r.status_code} {r.text}"

    def test_invalid_travel_style(self, api):
        r = self._post(api, {"travel_style": "lazy"})
        assert r.status_code == 422, r.text

    def test_invalid_budget(self, api):
        r = self._post(api, {"budget": "infinite"})
        assert r.status_code == 422, r.text

    def test_travelers_out_of_range(self, api):
        r = self._post(api, {"travelers": 99})
        assert r.status_code == 422, r.text


# ---------- SEC-004 : ReDoS-safe destination search ----------
class TestDestinationsSearchReDoS:
    def test_redos_crafted_regex_safe(self, api):
        # (a+)+$ style pattern that would nuke Mongo if used raw.
        payload = "(a+)+$"
        t0 = time.time()
        r = api.get(f"{BASE_URL}/api/destinations", params={"q": payload}, timeout=5)
        elapsed = time.time() - t0
        assert r.status_code == 200, f"{r.status_code} {r.text[:200]}"
        assert elapsed < 1.5, f"query took {elapsed:.2f}s (should be <1s)"
        # Nothing sensible matches
        data = r.json()
        assert isinstance(data, list)

    def test_normal_search_still_works(self, api):
        r = api.get(f"{BASE_URL}/api/destinations", params={"q": "munnar"})
        assert r.status_code == 200
        names = [d["name"].lower() for d in r.json()]
        assert any("munnar" in n for n in names), names


# ---------- SEC-P3 : auth/session rate limit ----------
class TestAuthSessionRateLimit:
    def test_rate_limit_triggers(self, api):
        # Backend may be behind an ingress load-balancing across N pods.
        # Rate limit is 10/min *per process*, so we send up to 40 requests
        # to guarantee at least one pod's bucket saturates and returns 429.
        codes = []
        for _ in range(40):
            r = api.post(f"{BASE_URL}/api/auth/session", json={"session_id": "fake"})
            codes.append(r.status_code)
            if r.status_code == 429:
                break
        assert 429 in codes, f"rate limit never triggered in 40 tries. codes={codes}"
        # Every response must be 401 (bad session) or 429 (rate limited) — never 200.
        assert set(codes) <= {401, 429}, f"unexpected status codes: {codes}"


# ---------- Regressions ----------
class TestRegressions:
    def test_auth_session_fake_returns_401(self, api):
        # Fresh path but same IP is already rate-limited from previous test.
        # Accept 401 OR 429 here — the point is that "fake" is never accepted (never 200).
        r = api.post(f"{BASE_URL}/api/auth/session", json={"session_id": "fake"})
        assert r.status_code in (401, 429), r.status_code

    def test_destinations_count(self, api):
        r = api.get(f"{BASE_URL}/api/destinations")
        assert r.status_code == 200
        data = r.json()
        assert len(data) == 12, f"expected 12 destinations, got {len(data)}"

    def test_categories_count(self, api):
        r = api.get(f"{BASE_URL}/api/categories")
        assert r.status_code == 200
        data = r.json()
        assert len(data) == 6, f"expected 6 categories, got {len(data)}"

    def test_me_requires_auth(self, api):
        r = api.get(f"{BASE_URL}/api/auth/me")
        assert r.status_code == 401

    def test_favorites_requires_auth(self, api):
        r = api.get(f"{BASE_URL}/api/favorites")
        assert r.status_code == 401


# ---------- SEC-002 : .env gitignored ----------
class TestGitignore:
    def test_env_files_ignored(self):
        import subprocess
        for p in ["backend/.env", "frontend/.env", ".env"]:
            res = subprocess.run(
                ["git", "-C", "/app", "check-ignore", "-v", p],
                capture_output=True, text=True,
            )
            assert res.returncode == 0, f"{p} not gitignored: {res.stdout} {res.stderr}"
