from datetime import date, timedelta

from django.core import signing
from django.test import override_settings
from rest_framework.test import APITestCase as _Base

from .auth import SALT


@override_settings(SHARED_PASSWORD="secret")
class APITestCase(_Base):
    """Every test starts signed in with a valid access token."""

    def setUp(self):
        super().setUp()
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + signing.dumps({"ok": 1}, salt=SALT))


class RequestApiTests(APITestCase):
    def payload(self, **kw):
        body = {
            "customer": {"full_name": "Alex Mwangi", "email": "alex@example.com", "phone": "+254700000000"},
            "vehicle": {"registration": "kda 123a", "make": "Toyota", "model": "Axio", "year": 2018},
            "service_type": "General maintenance",
            "description": "Routine servicing.",
            "appointment_date": (date.today() + timedelta(days=1)).isoformat(),
        }
        body.update(kw)
        return body

    def create(self):
        return self.client.post("/api/requests/", self.payload(), format="json")

    def test_submit_defaults_to_new(self):
        r = self.create()
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["status"], "NEW")
        self.assertEqual(r.data["vehicle"]["registration"], "KDA 123A")
        self.assertEqual(r.data["customer"]["email"], "alex@example.com")

    def test_list_patch_and_persist(self):
        rid = self.create().data["id"]
        self.assertEqual(len(self.client.get("/api/requests/").data), 1)
        r = self.client.patch(f"/api/requests/{rid}/", {"status": "IN_PROGRESS"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.client.get(f"/api/requests/{rid}/").data["status"], "IN_PROGRESS")

    def test_invalid_status_and_unknown_id(self):
        rid = self.create().data["id"]
        self.assertEqual(self.client.patch(f"/api/requests/{rid}/", {"status": "BAD"}, format="json").status_code, 400)
        self.assertEqual(self.client.patch("/api/requests/999/", {"status": "NEW"}, format="json").status_code, 404)

    def test_field_level_errors(self):
        body = self.payload()
        body["customer"]["email"] = "nope"
        body["vehicle"]["year"] = 1800
        body["appointment_date"] = "2020-01-01"
        r = self.client.post("/api/requests/", body, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("email", r.data["customer"])
        self.assertIn("year", r.data["vehicle"])
        self.assertIn("appointment_date", r.data)

    def test_search_and_filter(self):
        self.create()
        self.assertEqual(len(self.client.get("/api/requests/?search=kda").data), 1)
        self.assertEqual(len(self.client.get("/api/requests/?search=zzz").data), 0)
        self.assertEqual(len(self.client.get("/api/requests/?status=COMPLETED").data), 0)


class OperationsTests(APITestCase):
    def setUp(self):
        super().setUp()
        body = {
            "customer": {"full_name": "Jane Wanjiru", "email": "jane@example.com", "phone": "+254722000000"},
            "vehicle": {"registration": "KCB 456B", "make": "Mazda", "model": "Demio", "year": 2016},
            "service_type": "Oil service", "description": "Oil change.",
            "appointment_date": (date.today() + timedelta(days=1)).isoformat(),
        }
        self.req = self.client.post("/api/requests/", body, format="json").data["id"]
        self.item = self.client.post("/api/inventory/", {
            "sku": "OIL-5W30", "name": "Engine oil 5W-30 (1L)", "category": "Fluids",
            "quantity": 10, "reorder_level": 3, "unit_price": "1200.00"}, format="json").data["id"]

    def use(self, qty):
        return self.client.post("/api/parts-used/", {"service_request": self.req, "item": self.item, "quantity": qty}, format="json")

    def stock(self):
        return self.client.get(f"/api/inventory/{self.item}/").data["quantity"]

    def test_assign_technician(self):
        t = self.client.post("/api/technicians/", {"full_name": "Peter Otieno", "phone": "+254711000000", "specialty": "Engines"}, format="json").data["id"]
        r = self.client.patch(f"/api/requests/{self.req}/", {"technician": t}, format="json")
        self.assertEqual(r.data["technician_name"], "Peter Otieno")
        self.assertEqual(self.client.get(f"/api/technicians/{t}/").data["active_jobs"], 1)
        self.client.patch(f"/api/technicians/{t}/", {"is_active": False}, format="json")
        self.assertEqual(self.client.patch(f"/api/requests/{self.req}/", {"technician": t}, format="json").status_code, 400)

    def test_stock_decrement_restore_and_insufficient(self):
        r = self.use(4)
        self.assertEqual((r.status_code, r.data["unit_price"], self.stock()), (201, "1200.00", 6))
        self.assertEqual(self.use(7).status_code, 400)
        self.assertEqual(self.stock(), 6)
        self.client.delete(f"/api/parts-used/{r.data['id']}/")
        self.assertEqual(self.stock(), 10)

    def test_low_stock_filter(self):
        self.assertEqual(len(self.client.get("/api/inventory/?low_stock=true").data), 0)
        self.use(7)
        self.assertEqual(len(self.client.get("/api/inventory/?low_stock=true").data), 1)

    def test_invoice_totals_and_lifecycle(self):
        self.use(2)
        r = self.client.post("/api/invoices/", {"service_request": self.req, "labour_charge": "1600.00"}, format="json")
        self.assertEqual(r.status_code, 201)
        d = r.data
        self.assertEqual((d["number"], d["status"], d["parts_total"], d["tax_amount"], d["total"]),
                         ("INV-00001", "DRAFT", "2400.00", "640.00", "4640.00"))
        iid = d["id"]
        patch = lambda body: self.client.patch(f"/api/invoices/{iid}/", body, format="json")
        self.assertEqual(self.client.post("/api/invoices/", {"service_request": self.req}, format="json").status_code, 400)
        self.assertEqual(patch({"status": "PAID"}).status_code, 400)
        self.assertIsNotNone(patch({"status": "ISSUED"}).data["issued_at"])
        self.assertEqual(self.use(1).status_code, 400)
        self.assertEqual(patch({"labour_charge": "1.00"}).status_code, 400)
        self.assertEqual(patch({"status": "PAID"}).status_code, 200)
        self.assertEqual(patch({"status": "ISSUED"}).status_code, 400)


@override_settings(SHARED_PASSWORD="secret")
class AccessTests(_Base):
    def login(self, pw):
        return self.client.post("/api/auth/login/", {"password": pw}, format="json")

    def test_api_requires_token(self):
        for url in ("/api/requests/", "/api/invoices/", "/api/inventory/", "/api/technicians/", "/api/parts-used/"):
            self.assertEqual(self.client.get(url).status_code, 401)

    def test_login_flow(self):
        self.assertEqual(self.login("nope").status_code, 401)
        r = self.login("secret")
        self.assertEqual(r.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["token"])
        self.assertEqual(self.client.get("/api/requests/").status_code, 200)

    def test_garbage_token_rejected(self):
        self.client.credentials(HTTP_AUTHORIZATION="Bearer garbage")
        self.assertEqual(self.client.get("/api/requests/").status_code, 401)

    @override_settings(SHARED_PASSWORD="")
    def test_locked_when_no_password_configured(self):
        self.assertEqual(self.login("").status_code, 401)


# ---- Phase 1: public booking endpoints (no token) ----
from django.core.cache import cache  # noqa: E402

from .models import Customer, Technician  # noqa: E402


class PublicBookingTests(_Base):
    def setUp(self):
        cache.clear()  # throttle counters live in the cache

    def body(self, **kw):
        b = {
            "customer": {"full_name": "Web Customer", "email": "web@example.com", "phone": "+254733000000"},
            "vehicle": {"registration": "KDD 789C", "make": "Subaru", "model": "Forester", "year": 2017},
            "service_type": "Brakes", "description": "Brakes squeal when I stop.",
            "appointment_date": (date.today() + timedelta(days=2)).isoformat(),
        }
        b.update(kw)
        return b

    def test_services_are_public_with_safety_flag(self):
        r = self.client.get("/api/services/")
        self.assertEqual(r.status_code, 200)
        flags = {s["name"]: s["safety_check"] for s in r.data}
        self.assertTrue(flags["Brakes"])
        self.assertFalse(flags["Oil service"])

    def test_public_booking_is_tagged_and_flagged(self):
        tech = Technician.objects.create(full_name="T", phone="1")
        r = self.client.post("/api/requests/", self.body(technician=tech.pk), format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual((r.data["source"], r.data["status"], r.data["needs_technician_check"], r.data["technician"]),
                         ("WEBSITE", "NEW", True, None))
        ok = self.client.post("/api/requests/", self.body(service_type="Oil service"), format="json")
        self.assertFalse(ok.data["needs_technician_check"])

    def test_public_cannot_read_or_change_anything_else(self):
        rid = self.client.post("/api/requests/", self.body(), format="json").data["id"]
        self.assertEqual(self.client.get("/api/requests/").status_code, 401)
        self.assertEqual(self.client.get(f"/api/requests/{rid}/").status_code, 401)
        self.assertEqual(self.client.patch(f"/api/requests/{rid}/", {"status": "COMPLETED"}, format="json").status_code, 401)
        self.assertEqual(self.client.delete(f"/api/requests/{rid}/").status_code, 401)

    def test_booking_cannot_overwrite_existing_customer(self):
        self.client.post("/api/requests/", self.body(), format="json")
        evil = self.body()
        evil["customer"].update(full_name="Impostor", phone="+254000")
        self.assertEqual(self.client.post("/api/requests/", evil, format="json").status_code, 201)
        c = Customer.objects.get(email="web@example.com")
        self.assertEqual((c.full_name, c.phone), ("Web Customer", "+254733000000"))

    def test_unknown_service_and_long_description_rejected(self):
        self.assertEqual(self.client.post("/api/requests/", self.body(service_type="Teleport"), format="json").status_code, 400)
        self.assertEqual(self.client.post("/api/requests/", self.body(description="x" * 2001), format="json").status_code, 400)

    def test_public_booking_is_throttled(self):
        codes = [self.client.post("/api/requests/", self.body(), format="json").status_code for _ in range(31)]
        self.assertEqual(codes[:30], [201] * 30)
        self.assertEqual(codes[30], 429)
