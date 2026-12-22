import os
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
