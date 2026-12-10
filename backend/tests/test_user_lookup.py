"""Wyszukanie istniejącego konta po adresie e-mail i dodanie go jako pracownika."""


def lookup(env, email, who="admin"):
    return env.client.get(f"/api/institutions/{env.ids['institution']}/user-lookup",
                          headers=env.headers(who), params={"email": email})


def test_admin_finds_account_and_assigns_it(env):
    r = lookup(env, "  ALICE@example.com ")
    assert r.status_code == 200, r.text
    found = r.json()
    assert found["id"] == str(env.ids["alice"]) and found["already_employee"] is False

    r = env.client.post("/api/employees", headers=env.headers("admin"), json={
        "user_id": found["id"], "institution_id": str(env.ids["institution"]),
        "service_ids": [str(env.ids["service"])], "room": "12"})
    assert r.status_code == 201, r.text
    assert lookup(env, "alice@example.com").json()["already_employee"] is True


def test_lookup_rules(env):
    assert lookup(env, "staff@example.com").json()["already_employee"] is True
    assert lookup(env, "nobody@example.com").status_code == 404
    # Pracownik i administrator innej instytucji nie mogą wyszukiwać kont.
    assert lookup(env, "alice@example.com", who="staff").status_code == 403
    assert lookup(env, "alice@example.com", who="outsider").status_code == 403
