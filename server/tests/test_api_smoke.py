"""Endpoint-level smoke tests with Starlette's TestClient.

The client is deliberately **not** used as a context manager: that would run the
lifespan and reseed the developer database on every test run. These checks only
exercise routing, the auth guards and the public status contract.
"""

import unittest

from fastapi.testclient import TestClient

from server.main import app


class ApiSmokeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_root_describes_the_service(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["project"], "Budgetly")

    def test_health_reports_the_database(self):
        response = self.client.get("/api/v1/health")
        self.assertIn(response.status_code, (200, 503))
        body = response.json()
        self.assertIn("database", body)
        self.assertIn(body["database"]["dialect"], ("sqlite", "postgresql"))

    def test_system_status_is_public_and_wrapped(self):
        response = self.client.get("/api/v1/system/status")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertTrue(body["success"])
        self.assertIn("maintenance_mode", body["data"])
        self.assertIsInstance(body["data"]["maintenance_mode"], bool)

    def test_admin_endpoints_require_a_token(self):
        for path in ("/api/v1/admin/overview", "/api/v1/admin/audit-logs", "/api/v1/admin/settings"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 401, path)

    def test_admin_rejects_a_garbage_token(self):
        response = self.client.get(
            "/api/v1/admin/overview",
            headers={"Authorization": "Bearer not-a-real-token"},
        )
        self.assertEqual(response.status_code, 401)

    def test_login_rejects_unknown_credentials(self):
        response = self.client.post(
            "/api/v1/auth/login",
            json={"email": "nobody@budgetly.test", "password": "wrong-password"},
        )
        self.assertEqual(response.status_code, 401)
        self.assertIn("Incorrect email or password", response.json()["detail"])

    def test_login_validates_the_email_format(self):
        response = self.client.post(
            "/api/v1/auth/login",
            json={"email": "not-an-email", "password": "whatever"},
        )
        self.assertEqual(response.status_code, 422)

    def test_transactions_require_a_token(self):
        self.assertEqual(self.client.get("/api/v1/transactions").status_code, 401)

    def test_unknown_route_is_404(self):
        self.assertEqual(self.client.get("/api/v1/does-not-exist").status_code, 404)


if __name__ == "__main__":
    unittest.main()
