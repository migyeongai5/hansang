from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from src.app.main import app


class CrudResponseTests(TestCase):
    def test_missing_records_and_database_failures_have_distinct_responses(self):
        client = TestClient(app, raise_server_exceptions=False)
        resources = {
            "board": {"title": "제목", "content": "본문"},
            "item": {"name": "이름", "price": 1000, "rate": 1},
        }
        operations = (
            ("GET", "get", "select"),
            ("PUT", "modify", "update"),
            ("DELETE", "delete", "delete"),
        )
        for resource, payload in resources.items():
            for method, action, operation in operations:
                with self.subTest(resource=resource, method=method):
                    db = MagicMock()
                    execute = getattr(db.table.return_value, operation).return_value.eq.return_value.execute
                    request_args = {"json": payload} if method == "PUT" else {}
                    path = f"/{resource}/{action}/missing"
                    with patch(f"src.db.{resource}.get_client", return_value=db), patch("src.app.web.current_member", return_value={"role": "admin"}):
                        execute.return_value = SimpleNamespace(data=[])
                        self.assertEqual(client.request(method, path, **request_args).status_code, 404)
                        execute.side_effect = RuntimeError("database offline")
                        self.assertEqual(client.request(method, path, **request_args).status_code, 500)

class SpecAndCategoryTests(TestCase):
    """No real Supabase/LLM access; fixture values are fictional test markers."""

    def setUp(self):
        self.client = TestClient(app, raise_server_exceptions=False)

    def test_spec_only_returns_verified_requested_facts(self):
        record = {"id": "fixture", "spec": {
            "verified": True, "source": "FICTIONAL TEST SOURCE",
            "allergens": {"en": "FIXTURE_ALLERGEN", "ko": "FIXTURE_KO"},
            "microwave": {"en": "FIXTURE_MICROWAVE"},
        }}
        with patch("src.app.aichat_app.item.get_product_spec", return_value=record), patch("src.app.aichat_app.ask_llm") as llm:
            response = self.client.post("/aichat/spec", json={"product_id": "fixture", "question": "Allergens and microwave cooking?", "lang":"en"})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()["status"], "verified")
            self.assertIn("FIXTURE_ALLERGEN", response.json()["answer"])
            self.assertIn("FIXTURE_MICROWAVE", response.json()["answer"])
            self.assertEqual(response.json()["source"], "FICTIONAL TEST SOURCE")
            llm.assert_not_called()
            response = self.client.post("/aichat/spec", json={"product_id":"fixture", "question":"customs", "lang":"en"})
            self.assertEqual(response.json()["status"], "unverified")
            self.assertIsNone(response.json()["source"])

    def test_missing_unverified_or_failed_specs(self):
        payload = {"product_id":"fixture","question":"microwave","lang":"en"}
        for record in (None, {"spec":{"verified":False,"source":"fixture","microwave":{"en":"DO NOT SHOW"}}}):
            with patch("src.app.aichat_app.item.get_product_spec", return_value=record):
                response = self.client.post("/aichat/spec", json=payload)
                self.assertEqual(response.json()["status"], "unverified")
                self.assertNotIn("DO NOT SHOW", response.text)
        with patch("src.app.aichat_app.item.get_product_spec", side_effect=RuntimeError):
            self.assertEqual(self.client.post("/aichat/spec",json=payload).status_code,503)

    def test_products_lookup_exact_id_then_sku(self):
        db = MagicMock()
        eq = db.table.return_value.select.return_value.eq.return_value.limit.return_value.execute
        contains = db.table.return_value.select.return_value.contains.return_value.limit.return_value.execute
        eq.return_value = SimpleNamespace(data=[])
        contains.return_value = SimpleNamespace(data=[{"id":"fixture","name":"Fixture","spec":{"sku":"fixture-sku"}}])
        from src.db.item import get_product_spec
        with patch("src.db.item.get_client",return_value=db):
            self.assertEqual(get_product_spec("fixture-sku")["id"],"fixture")
        db.table.return_value.select.return_value.contains.assert_called_once_with("spec",{"sku":"fixture-sku"})

    def test_category_route_validates_and_filters(self):
        db = MagicMock()
        execute = db.table.return_value.select.return_value.eq.return_value.order.return_value.limit.return_value.execute
        execute.return_value = SimpleNamespace(data=[
            {"id":"notice-1","title":"Fixture notice","content":"Test","category":"NOTICE"},
            {"id":"review-2","title":"Not selected","content":"Test","category":"REVIEW"},
            {"id":"legacy","title":"Legacy","content":"Test","category":None},
        ])
        with patch("src.db.board.get_client",return_value=db):
            response = self.client.get("/board/category/NOTICE")
            self.assertEqual(response.status_code,200)
            self.assertEqual([r["id"] for r in response.json()],["notice-1"])
            self.assertEqual(self.client.get("/board/category/INVALID").status_code,422)

    def test_category_optional_for_existing_post_clients(self):
        with patch("src.app.board_app.board.create_board",return_value={"id":"fixture"}) as create, patch("src.app.web.current_member", return_value={"role": "admin"}):
            self.assertEqual(self.client.post("/board/create",json={"title":"Test","content":"Fixture"}).status_code,200)
            create.assert_called_with("Test","Fixture",None)
            self.assertEqual(self.client.post("/board/create",json={"title":"Test","content":"Fixture","category":"RECIPE"}).status_code,200)
            create.assert_called_with("Test","Fixture","RECIPE")
            self.assertEqual(self.client.post("/board/create",json={"title":"Test","content":"Fixture","category":"BAD"}).status_code,422)

class FirstLineSupportTests(TestCase):
    def setUp(self):
        self.client = TestClient(app, raise_server_exceptions=False)

    def test_all_twelve_catalog_products_and_support_never_write_orders(self):
        from src.app.aichat_app import _HANSANG_SKUS
        from src.app.web import MEALS
        self.assertEqual(_HANSANG_SKUS, {meal[0] for meal in MEALS})
        self.assertEqual(len(_HANSANG_SKUS), 12)
        with patch("src.app.aichat_app.item.get_product_spec", return_value=None), patch("src.app.aichat_app.aichat.create_wholesale_inquiry") as insert:
            for sku in sorted(_HANSANG_SKUS):
                result = self.client.post("/aichat/support", json={"product_id":sku,"question":"MOQ?","audience":"buyer","lang":"en"})
                self.assertEqual(result.status_code, 200)
                self.assertFalse(result.json()["saved"])
                self.assertTrue(result.json()["offer_wholesale"])
                self.assertIn("Needs confirmation", result.json()["facts"]["moq"])
            insert.assert_not_called()

    def test_verified_facts_and_missing_spec(self):
        fixture={"spec":{"verified":True,"source":"FICTIONAL TEST","storage_temperature_c":-20,"meat_excluded":True,"base_type":"SEAFOOD","box_units":8,"moq_boxes":20}}
        with patch("src.app.aichat_app.item.get_product_spec",return_value=fixture):
            response=self.client.post("/aichat/support",json={"product_id":"gimbap","question":"Carton size and MOQ?","audience":"buyer","lang":"en"})
            self.assertEqual(response.status_code,200)
            self.assertEqual(response.json()["facts"]["box_units"],"8 units/carton")
            self.assertEqual(response.json()["facts"]["moq"],"20 cartons")
            self.assertEqual(response.json()["source"],"FICTIONAL TEST")
        fixture["spec"]["verified"]=False
        with patch("src.app.aichat_app.item.get_product_spec",return_value=fixture):
            response=self.client.post("/aichat/support",json={"product_id":"gimbap","question":"Storage","lang":"en"})
            self.assertFalse(response.json()["verified"])
            self.assertNotIn("20 cartons", response.json()["answer"])
            self.assertIn("-18", response.json()["facts"]["storage_temperature"])
        with patch("src.app.aichat_app.item.get_product_spec",side_effect=RuntimeError):
            response=self.client.post("/aichat/support",json={"product_id":"gimbap","question":"Storage","lang":"ko"})
            self.assertEqual(response.status_code,200)
            self.assertEqual(response.json()["spec_status"],"unavailable")

    def test_wholesale_is_explicit_disabled_by_default_and_safe_when_enabled(self):
        from uuid import uuid4
        payload={"request_id":str(uuid4()),"product_id":"gimbap","requested_boxes":25,"destination_country":"Test country","company_name":"Test company","business_email":"buyer@example.invalid","confirmed":False}
        with patch.dict("os.environ",{"WHOLESALE_REQUESTS_ENABLED":"false"}),patch("src.app.aichat_app.aichat.create_wholesale_inquiry") as insert:
            self.assertEqual(self.client.post("/aichat/wholesale",json=payload).status_code,422)
            payload["confirmed"]=True
            self.assertEqual(self.client.post("/aichat/wholesale",json=payload).status_code,503)
            insert.assert_not_called()
        with patch.dict("os.environ",{"WHOLESALE_REQUESTS_ENABLED":"true"}),patch("src.app.aichat_app.aichat.create_wholesale_inquiry",return_value="recorded") as insert:
            response=self.client.post("/aichat/wholesale",json=payload)
            self.assertEqual(response.status_code,200)
            record=insert.call_args.args[0]
            self.assertEqual(record["order_type"],"WHOLESALE")
            self.assertEqual(record["status"],"REQUESTED")
            self.assertEqual(record["requested_boxes"],25)
            self.assertNotIn(payload["business_email"],response.text)
            insert.return_value="already_recorded"
            self.assertTrue(self.client.post("/aichat/wholesale",json=payload).json()["duplicate"])
            insert.side_effect=RuntimeError
            self.assertEqual(self.client.post("/aichat/wholesale",json=payload).status_code,503)


class MealPlanPreviewTests(TestCase):
    def test_weekly_price_and_free_shipping(self):
        client=TestClient(app)
        for count in (1,2,3):
            result=client.post("/item/meal-plan/preview",json={"days":7,"meals_per_day":count})
            self.assertEqual(result.status_code,200)
            plan=result.json()
            self.assertEqual(plan["meal_count"],7*count)
            self.assertEqual(plan["subtotal_price_krw"],70000*count)
            expected_saving=sum(1000 for m in plan["meals"] if m["id"] in {"bibimbap-bowl","chicken-bowl","salmon-rice"})
            self.assertEqual(plan["discount_krw"],expected_saving)
            self.assertEqual(plan["total_price_krw"],70000*count-expected_saving)
            self.assertEqual(plan["shipping_fee_krw"],0)
        self.assertEqual(client.post("/item/meal-plan/preview",json={"days":30}).status_code,422)
    def test_selected_quantity_promotional_prices(self):
        client = TestClient(app)
        for qty in (1,6,7,8,21):
            with self.subTest(quantity=qty):
                selected = list(range(qty))
                result = client.post("/item/meal-plan/preview", json={
                    "days": 7, "meals_per_day": 3, "selected_indices": selected
                })
                self.assertEqual(result.status_code, 200)
                plan = result.json()
                self.assertEqual(plan["meal_count"], qty)
                self.assertEqual(plan["selected_indices"], selected)
                self.assertEqual(plan["subtotal_price_krw"], qty * 10000)
                saving=sum(1000 for m in plan["meals"] if m["id"] in {"bibimbap-bowl","chicken-bowl","salmon-rice"})
                self.assertEqual(plan["discount_krw"],saving)
                self.assertEqual(plan["total_price_krw"],qty*10000-saving)
                self.assertEqual(plan["shipping_fee_krw"], 0)
                self.assertEqual(sum(batch["kits"] for batch in plan["delivery_batches"]), qty)
                self.assertEqual(sum(item["quantity"] for batch in plan["delivery_batches"] for item in batch["packing_list"]), qty)

    def test_weekly_preview(self):
        client=TestClient(app);p=client.post("/item/meal-plan/preview",json={"days":7,"meals_per_day":3}).json()
        ids=p["menu_ids"];ids[0]="rice-ball"
        data={"days":7,"meals_per_day":3,"menu_ids":ids,"confirmed":True}
        result=client.post("/item/meal-plan/request-preview",json=data)
        self.assertEqual(result.status_code,200);receipt=result.json()
        self.assertEqual(receipt["total_price_krw"],207000);self.assertEqual(receipt["menu_ids"][0],"rice-ball");self.assertFalse(receipt["recorded"])
        self.assertEqual(client.post("/item/meal-plan/request-preview",json={**data,"confirmed":False}).status_code,400)
    def test_new_year_sale_is_only_for_featured_menus(self):
        client=TestClient(app)
        catalog=client.get("/item/meal-plan/catalog").json()
        sale={m["id"]:m for m in catalog["menus"] if m["sale_percent"]}
        self.assertEqual(set(sale),{"bibimbap-bowl","chicken-bowl","salmon-rice"})
        self.assertTrue(all(m["price_krw"]==9000 and m["original_price_krw"]==10000 for m in sale.values()))
        ids=["bibimbap-bowl","japchae-tofu","salmon-rice","soft-tofu","chicken-bowl","tofu-roll","abalone-rice"]
        plan=client.post("/item/meal-plan/preview",json={"days":7,"meals_per_day":1,"meal_slots":["lunch"],"menu_ids":ids,"selected_indices":[0,1,2]}).json()
        self.assertEqual(plan["sale_count"],2)
        self.assertEqual(plan["subtotal_price_krw"],30000)
        self.assertEqual(plan["discount_krw"],2000)
        self.assertEqual(plan["total_price_krw"],28000)
        self.assertEqual([m["price_krw"] for m in plan["meals"]],[9000,10000,9000])

    def test_invalid(self):
        client=TestClient(app)
        for data in ({"days":8},{"days":7,"meals_per_day":4},{"days":7,"meals_per_day":2,"meal_slots":["dinner","dinner"]},{"days":7,"menu_ids":["pumpkin-porridge"]*21},{"days":7,"start_date":"2000-01-01"}):
            self.assertEqual(client.post("/item/meal-plan/preview",json=data).status_code,422)
    def test_locales_and_support(self):
        client=TestClient(app)
        for lang in ("ko","en"):
            self.assertEqual(len(client.get("/item/meal-plan/catalog",params={"lang":lang}).json()["menus"]),24)
            for url in ("/","/admin","/my-page","/docs"):self.assertEqual(client.get(url,params={"lang":lang}).status_code,200)
            home=client.get("/",params={"lang":lang}).text
            self.assertIn('data-store-nav="seoul-branches"',home)
            self.assertIn('data-store-view="seoul-branches"',home)
            self.assertEqual(home.count('class="popularity-age-card"'),6)
            self.assertIn('class="popularity-overall"',home)
            self.assertIn("10,000",client.post("/item/meal-plan/support",json={"product_id":"bibimbap","question":"price","lang":lang}).json()["answer"])

    
class ApiPermissionTests(TestCase):
    def test_guest_and_normal_member_cannot_modify_catalog_or_board(self):
        client = TestClient(app)
        for resource, body in (
            ("item", {"name": "Fixture", "price": 10000, "rate": 1}),
            ("board", {"title": "Fixture", "content": "Test"}),
        ):
            for method, action, kwargs in (
                ("POST", "create", {"json": body}),
                ("PUT", "modify/fixture", {"json": body}),
                ("DELETE", "delete/fixture", {}),
            ):
                path = f"/{resource}/{action}"
                with self.subTest(path=path), patch(f"src.db.{resource}.get_client") as db:
                    self.assertEqual(client.request(method, path, **kwargs).status_code, 401)
                    with patch("src.app.web.current_member", return_value={"role": "member"}):
                        self.assertEqual(client.request(method, path, **kwargs).status_code, 403)
                    with patch("src.app.web.current_member", return_value={"role": "admin"}):
                        self.assertEqual(client.request(method, path, headers={"Origin": "https://untrusted.example"}, **kwargs).status_code, 403)
                    db.assert_not_called()

    def test_admin_can_create_and_public_read_remains_open(self):
        client = TestClient(app)
        with patch("src.app.item_app.item.create_item", return_value={"id": "fixture"}) as create:
            with patch("src.app.web.current_member", return_value={"role": "admin"}):
                result = client.post("/item/create", json={"name": "Fixture", "price": 10000, "rate": 1})
                self.assertEqual(result.status_code, 200)
                create.assert_called_once()
        with patch("src.app.item_app.item.list_items", return_value=[]) as read:
            self.assertEqual(client.get("/item/getall").status_code, 200)
            read.assert_called_once()

    def test_admin_saves_product_spec_and_board_category(self):
        client = TestClient(app)
        spec = {"servings": 1, "ingredients": ["test"]}
        with patch("src.app.web.current_member", return_value={"role": "admin"}):
            for method, suffix in (("POST", "create"), ("PUT", "modify/fixture")):
                item_call = "create_item" if method == "POST" else "update_item"
                board_call = "create_board" if method == "POST" else "update_board"
                with patch("src.app.item_app.item." + item_call, return_value={"id": "fixture"}) as write:
                    response = client.request(method, "/item/" + suffix, json={"name": "Fixture", "price": 10000, "rate": 1, "spec": spec})
                    self.assertEqual(response.status_code, 200)
                    self.assertEqual(write.call_args.args[-1], spec)
                with patch("src.app.board_app.board." + board_call, return_value={"id": "fixture"}) as write:
                    response = client.request(method, "/board/" + suffix, json={"title": "Fixture", "content": "Test", "category": "NOTICE"})
                    self.assertEqual(response.status_code, 200)
                    self.assertEqual(write.call_args.args[-1], "NOTICE")
            self.assertEqual(client.post("/item/create", json={"name": "Fixture", "price": 10000, "rate": 1, "spec": []}).status_code, 422)
            self.assertEqual(client.post("/board/create", json={"title": "Fixture", "content": "Test", "category": "INVALID"}).status_code, 422)

    def test_legacy_chat_never_reads_or_writes_history(self):
        client = TestClient(app)
        with patch("src.app.aichat_app.aichat.list_chat") as history, patch("src.app.aichat_app.aichat.create_chat") as write, patch("src.app.aichat_app.ask_llm") as llm:
            response = client.post("/aichat/", json={"user_id": "fixture", "question": "Test"})
            self.assertEqual(response.status_code, 410)
            history.assert_not_called()
            write.assert_not_called()
            llm.assert_not_called()

class AdminDashboardTests(TestCase):
    def test_public_demo_dashboard_and_real_admin_role(self):
        import secrets
        import time
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from src.app import web
        with TemporaryDirectory(prefix="hansang-admin-") as folder, patch.object(web, "MEMBER_DB", Path(folder) / "test.sqlite3"), patch.object(web, "cloud_enabled", return_value=False):
            web.init_member_db()
            client = TestClient(app, follow_redirects=False)
            guest = client.get("/admin?lang=ko")
            self.assertEqual(guest.status_code, 200)
            self.assertIn('data-mode="demo"', guest.text)
            from html import unescape
            import json, re
            orders=json.loads(unescape(re.search(r'data-demo-orders="([^"]+)"',guest.text).group(1)))
            self.assertEqual(len(orders),100)
            self.assertEqual(len({r["id"] for r in orders}),100)
            self.assertTrue(all(r["total_price_krw"] == r["quantity"] * 10000 for r in orders))
            self.assertIn("/admin?lang=ko", client.get("/?lang=ko").text)
            for role, expected in (("member", 200), ("admin", 200)):
                token = secrets.token_urlsafe(32)
                with web.member_db() as db:
                    mid = db.execute(
                        "INSERT INTO members(username,password_salt,password_hash,full_name,address,phone,role,created_at) VALUES(?,?,?,?,?,?,?,?)",
                        ("fixture_"+role,"test","test","Fixture","Test address","00000000",role,int(time.time()))
                    ).lastrowid
                    db.execute("INSERT INTO sessions VALUES(?,?,?)", (web.token_digest(token), mid, int(time.time())+600))
                client.cookies.set(web.SESSION_COOKIE,token)
                response = client.get("/admin?lang=ko")
                self.assertEqual(response.status_code,expected)
                self.assertIn('id="admin-dashboard"', response.text)
                self.assertIn('id="admin-panels"', response.text)
                self.assertIn('data-mode="live"' if role=="admin" else 'data-mode="demo"', response.text)
                self.assertIn('data-mode="demo"', client.get("/admin?demo=1").text)
                self.assertIn("no-store",response.headers["cache-control"])
                en = client.get("/admin?lang=en")
                self.assertEqual(en.status_code,expected)
                if role=="admin":
                    self.assertIn("Product records",en.text)
                    profile=client.get("/my-page?lang=ko")
                    self.assertIn('href="/admin?lang=ko"',profile.text)
                else:
                    self.assertNotIn('href="/admin?lang=ko"',client.get("/my-page?lang=ko").text)

class CloudMealAndOrderTests(TestCase):
    def test_tteokguk_collection_has_three_menu_kits_and_set_total(self):
        from src.app.item_app import TTEOKGUK_IDS
        client=TestClient(app)
        response=client.get("/item/meal-plan/catalog").json()
        menus=[m for m in response["menus"] if m.get("new_year_tteokguk")]
        self.assertEqual([m["id"] for m in menus],list(TTEOKGUK_IDS))
        self.assertTrue(all(m["price_krw"]==10000 and m["servings"]==1 and m["image"]=="/web-assets/"+m["id"]+".jpg" and m["image_tile"] is None for m in menus))
        draft={"days":7,"meals_per_day":1,"meal_slots":["lunch"],"menu_ids":list(TTEOKGUK_IDS)+["bibimbap-bowl"]*4,"selected_indices":[0,1,2]}
        result=client.post("/item/meal-plan/preview",json=draft)
        self.assertEqual(result.status_code,200)
        self.assertEqual(result.json()["total_price_krw"],30000)
        self.assertEqual(result.json()["meal_count"],3)

    def test_database_meal_catalog_filters_drafts_and_fixed_price(self):
        from src.app.item_app import load_plan_catalog
        db=MagicMock()
        db.table.return_value.select.return_value.contains.return_value.order.return_value.execute.return_value=SimpleNamespace(data=[
            {"id":"new-menu","name":"Fixture","price":10000,"spec":{"hansang_meal":True,"active":True,"slots":["lunch"],"name_en":"Fixture EN"}},
            {"id":"draft","name":"Draft","price":10000,"spec":{"active":False,"slots":["lunch"]}},
            {"id":"wrong-price","name":"Wrong","price":5000,"spec":{"active":True,"slots":["lunch"]}},
        ])
        with patch("src.app.item_app.db_catalog_enabled",return_value=True),patch("src.db.item.get_client",return_value=db):
            self.assertEqual([m["id"] for m in load_plan_catalog("ko")],["new-menu"])
            self.assertEqual(load_plan_catalog("en")[0]["name"],"Fixture EN")
            c=TestClient(app)
            r=c.post("/item/meal-plan/preview",json={"days":7,"meals_per_day":1,"meal_slots":["lunch"]})
            self.assertEqual(r.status_code,200)
            self.assertEqual(r.json()["menu_ids"],["new-menu"]*7)
            self.assertEqual(r.json()["total_price_krw"],70000)
            self.assertEqual(c.post("/item/meal-plan/preview",json={"days":7,"meals_per_day":1,"meal_slots":["lunch"],"menu_ids":["draft"]*7}).status_code,422)

    def test_order_guards_and_server_computed_snapshot(self):
        from uuid import uuid4
        client=TestClient(app)
        owner=str(uuid4());oid=str(uuid4())
        draft={"days":7,"meals_per_day":1,"meal_slots":["lunch"],"menu_ids":["bibimbap-bowl"]*7,"selected_indices":[0,2]}
        preview=client.post("/item/meal-plan/preview",json=draft).json()
        db=MagicMock()
        chain=db.table.return_value
        chain.select.return_value.eq.return_value.eq.return_value.limit.return_value.execute.return_value=SimpleNamespace(data=[])
        chain.insert.return_value.execute.return_value=SimpleNamespace(data=[{"id":oid,"total_price_krw":18000,"status":"TEST_REQUESTED"}])
        with patch("src.app.web.cloud_enabled",return_value=True),patch("src.app.web.db_catalog_enabled",return_value=True),patch("src.app.web.get_client",return_value=db),patch("src.app.web.stored_cart",return_value=draft),patch("src.app.web.cart_plan",return_value=preview):
            with patch("src.app.web.current_member",return_value=None):
                self.assertEqual(client.post("/account/orders",json={"confirmed":True,"request_id":oid}).status_code,401)
            with patch("src.app.web.current_member",return_value={"id":owner,"role":"member"}):
                self.assertEqual(client.get("/account/admin/orders").status_code,403)
                self.assertEqual(client.post("/account/orders",json={"confirmed":False,"request_id":oid}).status_code,400)
                r=client.post("/account/orders",json={"confirmed":True,"request_id":oid,"customer_id":"other","total_price_krw":1})
                self.assertEqual(r.status_code,200)
                self.assertFalse(r.json()["charged"])
                record=chain.insert.call_args.args[0]
                self.assertEqual(record["customer_id"],owner)
                self.assertEqual(record["quantity"],2)
                self.assertEqual(record["total_price_krw"],18000)
                self.assertEqual(len(record["meals"]),2)
                chain.insert.reset_mock()
                chain.select.return_value.eq.return_value.eq.return_value.limit.return_value.execute.return_value=SimpleNamespace(data=[{"id":oid,"total_price_krw":18000,"status":"TEST_REQUESTED"}])
                self.assertEqual(client.post("/account/orders",json={"confirmed":True,"request_id":oid}).status_code,200)
                chain.insert.assert_not_called()

    def test_customer_order_list_always_filters_by_verified_member(self):
        from uuid import uuid4
        uid=str(uuid4())
        db=MagicMock()
        q=db.table.return_value.select.return_value.eq.return_value.order.return_value.limit.return_value.execute
        q.return_value=SimpleNamespace(data=[])
        with patch("src.app.web.cloud_enabled",return_value=True),patch("src.app.web.current_member",return_value={"id":uid,"role":"member"}),patch("src.app.web.get_client",return_value=db):
            self.assertEqual(TestClient(app).get("/account/orders?customer_id=other").status_code,200)
            db.table.return_value.select.return_value.eq.assert_called_with("customer_id",uid)

class HomeChatTests(TestCase):
    def setUp(self):
        self.client = TestClient(app, raise_server_exceptions=False)
        self.payload = {"question": "Recommend salmon for dinner", "lang": "en"}
        self.catalog = [{"id":"salmon-rice","name":"Salmon rice","slots":["dinner"]}]

    def test_home_chat_validates_model_menu_ids(self):
        with patch("src.app.aichat_app._reserve_home_call"), patch("src.app.item_app.load_plan_catalog", return_value=self.catalog), patch("src.app.aichat_app.ask_llm", return_value={"model":"test-model","answer":'{"answer":"Try salmon rice","menu_ids":["salmon-rice","invented","salmon-rice"]}'}) as llm:
            response=self.client.post("/aichat/home",json=self.payload)
            self.assertEqual(response.status_code,200)
            self.assertEqual(response.json()["menu_ids"],["salmon-rice"])
            self.assertEqual(response.json()["provider"],"openai")
            self.assertFalse(response.json()["saved"])
            self.assertEqual(llm.call_args.kwargs["max_output_tokens"],450)

    def test_home_chat_does_not_forward_email(self):
        with patch("src.app.aichat_app.ask_llm") as llm:
            response=self.client.post("/aichat/home",json={"question":"my email is test@example.com","lang":"en"})
            self.assertEqual(response.status_code,422)
            llm.assert_not_called()

    def test_home_chat_rate_limit(self):
        from fastapi import HTTPException
        with patch("src.app.aichat_app._reserve_home_call",side_effect=HTTPException(429,"limit")), patch("src.app.aichat_app.ask_llm") as llm:
            response=self.client.post("/aichat/home",json=self.payload)
            self.assertEqual(response.status_code,429)
            llm.assert_not_called()

    def test_home_chat_bad_model_output(self):
        with patch("src.app.aichat_app._reserve_home_call"), patch("src.app.item_app.load_plan_catalog",return_value=self.catalog), patch("src.app.aichat_app.ask_llm",return_value={"model":"test","answer":"not JSON"}):
            response=self.client.post("/aichat/home",json=self.payload)
            self.assertEqual(response.status_code,503)
