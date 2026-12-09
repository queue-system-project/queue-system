"""Zapis zdjęcia po scaleniu zmian profilu i weryfikacji kontaktów."""
import asyncio
import base64

import pytest

from app.models.users import User
from test_email_auth import capture_mail


# Jednopikselowy JPEG bez metadanych osobowych.
JPEG = (
    "/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/"
    "2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/"
    "wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/"
    "8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD8qqKKKAP/2Q=="
)
IMAGE = "data:image/jpeg;base64," + JPEG
PATH = "/api/users/me/profile-image"


def test_photo_persists_for_owner_and_reset_keeps_it(env, monkeypatch):
    messages = capture_mail(monkeypatch)
    result = env.client.put(PATH, headers=env.headers("alice"), json={"profile_image": IMAGE})
    assert result.status_code == 200, result.text
    assert result.json()["profile_image"] == IMAGE
    profile = env.client.get(f"/api/users/{env.ids['alice']}", headers=env.headers("alice"))
    assert profile.json()["profile_image"] == IMAGE
    assert env.client.post("/api/auth/forgot-password", json={"login": "alice@example.com"}).status_code == 200
    reset = {"login": "alice@example.com", "verification_code": messages[-1][1], "new_password": "New-password-123"}
    assert env.client.post("/api/auth/verify-reset-code", json={"login": reset["login"], "code": reset["verification_code"]}).status_code == 200
    assert env.client.post("/api/auth/reset-password", json=reset).status_code == 200
    assert env.client.put(PATH, headers=env.headers("alice"), json={"profile_image": IMAGE}).status_code == 401

    async def verify():
        async with env.sessions() as db:
            assert (await db.get(User, env.ids["alice"])).profile_image == IMAGE
            assert (await db.get(User, env.ids["bob"])).profile_image is None
    asyncio.run(verify())


def test_photo_requires_active_session(env):
    assert env.client.put(PATH, json={"profile_image": IMAGE}).status_code == 401
    async def deactivate():
        async with env.sessions.begin() as db:
            (await db.get(User, env.ids["alice"])).is_active = False
    asyncio.run(deactivate())
    assert env.client.put(PATH, headers=env.headers("alice"), json={"profile_image": IMAGE}).status_code == 401


@pytest.mark.parametrize("value,status", [
    ("data:image/png;base64," + JPEG, 400),
    ("data:image/jpeg;base64,not-base64!", 400),
    ("data:image/jpeg;base64," + base64.b64encode(b"not a jpeg").decode(), 400),
    ("data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff" + b"x" * (500 * 1024)).decode(), 413),
])
def test_rejected_photo_does_not_overwrite_profile(env, value, status):
    assert env.client.put(PATH, headers=env.headers("alice"), json={"profile_image": IMAGE}).status_code == 200
    assert env.client.put(PATH, headers=env.headers("alice"), json={"profile_image": value}).status_code == status
    async def verify():
        async with env.sessions() as db:
            assert (await db.get(User, env.ids["alice"])).profile_image == IMAGE
    asyncio.run(verify())
