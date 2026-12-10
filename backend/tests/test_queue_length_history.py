"""Historia długości kolejki: zapis przy zmianach i odczyt przez API."""
from test_day_closure import join


def history(env, who="staff", **params):
    return env.client.get(f"/api/institutions/{env.ids['institution']}/queue-length-history",
                          headers=env.headers(who), params=params)


def test_queue_length_history_records_changes(env):
    alice = join(env, "alice")
    join(env, "bob")
    r = env.client.post("/api/queue/cancel", headers=env.headers("alice"), json={
        "user_id": str(env.ids["alice"]), "queue_entry_id": alice["id"]})
    assert r.status_code == 200, r.text

    r = history(env, service_id=str(env.ids["service"]))
    assert r.status_code == 200, r.text
    points = r.json()
    assert [p["queue_length"] for p in points] == [1, 2, 1]
    assert all(p["service_id"] == str(env.ids["service"]) for p in points)
    assert points == sorted(points, key=lambda p: p["recorded_at"])

    # Inny dzień nie ma historii.
    assert history(env, day="2000-01-01").json() == []


def test_queue_length_history_access(env):
    join(env, "alice")
    assert history(env, "admin").status_code == 200
    assert history(env, "alice").status_code == 403
    assert history(env, "outsider").status_code == 403
