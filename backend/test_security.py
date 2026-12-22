import os
import requests
from weather_fallback import normalize_met
import time
import unittest
from unittest.mock import patch

os.environ["FIREBASE_PROJECT_ID"] = "test-project"

from app import app

CLAIMS = {"iss": "https://securetoken.google.com/test-project", "sub": "test-user",
          "auth_time": time.time() - 10, "email_verified": True}
HEADERS = {"Authorization": "Bearer test-token"}
FIELD = {"soil_type": "red", "season": "kharif", "water": "low", "ph": 6.5, "rainfall": 750}

class SecurityTests(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def test_public_and_legacy_routes(self):
        self.assertEqual(self.client.get("/api/health").status_code, 200)
        self.assertEqual(self.client.get("/api/crops").status_code, 401)
        self.assertEqual(self.client.get("/api/farms").status_code, 410)
        self.assertEqual(self.client.delete("/api/farms/1").status_code, 410)

    @patch("app.id_token.verify_firebase_token", side_effect=ValueError)
    def test_invalid_token(self, _verify):
        self.assertEqual(self.client.get("/api/crops", headers=HEADERS).status_code, 401)

    @patch("app.id_token.verify_firebase_token", return_value=CLAIMS)
    def test_validation(self, _verify):
        self.assertEqual(self.client.post("/api/recommend", json=FIELD, headers=HEADERS).status_code, 200)
        for bad in [[], {"ph": "NaN"}, {"ph": 15}, {"soil_type": 123}, {"rainfall": -1}]:
            body = bad if isinstance(bad, list) else {**FIELD, **bad}
            self.assertEqual(self.client.post("/api/recommend", json=body, headers=HEADERS).status_code, 400)

    @patch("app.id_token.verify_firebase_token", return_value=CLAIMS)
    def test_existing_advisory_features(self, _verify):
        crop_response = self.client.get("/api/crops?q=ragi", headers=HEADERS)
        self.assertEqual(crop_response.status_code, 200)
        self.assertEqual(crop_response.json[0]["id"], "ragi")
        field = self.client.post("/api/field-recommend", json={**FIELD, "latitude": 12, "longitude": 77,
                                "temperature": 28, "forecast_rain_7d": 25}, headers=HEADERS)
        self.assertEqual(field.status_code, 200)
        self.assertTrue(field.json["results"])
        soil = {"crop_id": "ragi", "n": 35, "p": 25, "k": 30, "ph": 6.5}
        self.assertEqual(self.client.post("/api/soil-analysis", json=soil, headers=HEADERS).status_code, 200)
        fertilizer = self.client.post("/api/fertilizer-advice", json={**soil, "stage": "vegetative",
                      "lab_ratings": {"n": "low", "p": "adequate", "k": "high"}}, headers=HEADERS)
        self.assertEqual(fertilizer.status_code, 200)
        self.assertTrue(fertilizer.json["market_products"])

    @patch("app.id_token.verify_firebase_token", return_value=CLAIMS)
    @patch("app.requests.get")
    def test_weather_proxy(self, upstream, _verify):
        forecast = upstream.return_value
        forecast.ok = False
        forecast.json.return_value = {"current": {"time": "2026-12-22T12:00", "weather_code": 0},
                                       "hourly": {"time": ["2026-12-22T12:00"], "uv_index": [3]},
                                       "daily": {"time": ["2026-12-22"]}}
        response = self.client.get("/api/weather?lat=12&lon=77", headers=HEADERS)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["current"]["uv_index"], 3)
        self.assertEqual(self.client.get("/api/weather?lat=NaN&lon=77", headers=HEADERS).status_code, 400)

    @patch("app.id_token.verify_firebase_token", return_value=CLAIMS)
    @patch("app.met_forecast")
    @patch("app.requests.get")
    def test_weather_fallback(self, upstream, fallback, _verify):
        upstream.return_value.raise_for_status.side_effect = requests.HTTPError("upstream blocked")
        upstream.return_value.ok = False
        payload = {"properties": {"timeseries": [
            {"time": "2026-12-22T12:00:00Z", "data": {
                "instant": {"details": {"air_temperature": 25, "wind_speed": 3}},
                "next_1_hours": {"summary": {"symbol_code": "rain_day"},
                                 "details": {"precipitation_amount": 2}}
            }},
            {"time": "2026-12-22T13:00:00Z", "data": {
                "instant": {"details": {"air_temperature": 28}}
            }}
        ]}}
        fallback.return_value = normalize_met(payload)
        response = self.client.get("/api/weather?lat=12&lon=77", headers=HEADERS)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["source"], "MET Norway")
        self.assertEqual(response.json["current"]["wind_speed_10m"], 10.8)
        self.assertEqual(response.json["daily"]["temperature_2m_max"], [28])
        self.assertIsNone(response.json["daily"]["precipitation_sum"][0])

    @patch("app.id_token.verify_firebase_token", return_value={**CLAIMS, "email_verified": False})
    def test_unverified_email(self, _verify):
        self.assertEqual(self.client.get("/api/crops", headers=HEADERS).status_code, 403)

    def test_cors(self):
        good = self.client.get("/api/health", headers={"Origin": "https://agrismart-ja5o.onrender.com"})
        self.assertEqual(good.headers.get("Access-Control-Allow-Origin"), "https://agrismart-ja5o.onrender.com")
        denied = self.client.get("/api/health", headers={"Origin": "https://example.invalid"})
        self.assertIsNone(denied.headers.get("Access-Control-Allow-Origin"))

if __name__ == "__main__":
    unittest.main()
