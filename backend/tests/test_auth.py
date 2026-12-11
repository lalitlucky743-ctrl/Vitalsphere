from __future__ import annotations

from httpx import AsyncClient

from app.core.config import get_settings


async def test_register_clinic_and_me(client: AsyncClient, strong_password: str) -> None:
    reg_res = await client.post(
        "/api/v1/auth/register-clinic",
        json={
            "clinic_name": "Northside Medical",
            "admin_name": "Dr. Maya Lin",
            "email": "maya@northside.test",
            "password": strong_password,
        },
    )
    assert reg_res.status_code == 201
    body = reg_res.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]
    assert body["user"]["role"] == "admin"
    assert body["user"]["clinic"]["name"] == "Northside Medical"

    cookie_name = get_settings().REFRESH_COOKIE_NAME
    assert cookie_name in reg_res.cookies

    me_res = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {body['access_token']}"},
    )
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "maya@northside.test"


async def test_duplicate_email_returns_standard_error(
    client: AsyncClient, strong_password: str
) -> None:
    payload = {
        "clinic_name": "Clinic One",
        "admin_name": "Admin One",
        "email": "dup@clinic.test",
        "password": strong_password,
    }
    first = await client.post("/api/v1/auth/register-clinic", json=payload)
    assert first.status_code == 201

    second = await client.post("/api/v1/auth/register-clinic", json=payload)
    assert second.status_code == 409
    err = second.json()["error"]
    assert err["code"] == "EMAIL_EXISTS"
    assert isinstance(err["details"], list)


async def test_login_lockout_after_repeated_failures(
    client: AsyncClient, strong_password: str
) -> None:
    await client.post(
        "/api/v1/auth/register-clinic",
        json={
            "clinic_name": "Lockout Clinic",
            "admin_name": "Admin Lock",
            "email": "lock@clinic.test",
            "password": strong_password,
        },
    )

    max_attempts = get_settings().LOGIN_MAX_ATTEMPTS
    for attempt in range(max_attempts):
        res = await client.post(
            "/api/v1/auth/login",
            json={"email": "lock@clinic.test", "password": "WrongPassword123!"},
        )
        if attempt < max_attempts - 1:
            assert res.status_code == 401
            assert res.json()["error"]["code"] == "INVALID_CREDENTIALS"
        else:
            assert res.status_code == 423
            assert res.json()["error"]["code"] == "ACCOUNT_LOCKED"

    # Even correct password is blocked while locked
    blocked = await client.post(
        "/api/v1/auth/login",
        json={"email": "lock@clinic.test", "password": strong_password},
    )
    assert blocked.status_code == 423


async def test_refresh_rotation_and_logout(client: AsyncClient, strong_password: str) -> None:
    reg_res = await client.post(
        "/api/v1/auth/register-clinic",
        json={
            "clinic_name": "Token Clinic",
            "admin_name": "Admin Token",
            "email": "token@clinic.test",
            "password": strong_password,
        },
    )
    cookie_name = get_settings().REFRESH_COOKIE_NAME
    old_refresh = reg_res.cookies.get(cookie_name)
    assert old_refresh

    refresh_res = await client.post(
        "/api/v1/auth/refresh",
        cookies={cookie_name: old_refresh},
    )
    assert refresh_res.status_code == 200
    new_refresh = refresh_res.cookies.get(cookie_name)
    assert new_refresh
    assert new_refresh != old_refresh

    # Reusing the rotated token triggers revocation and 401
    reuse_res = await client.post(
        "/api/v1/auth/refresh",
        cookies={cookie_name: old_refresh},
    )
    assert reuse_res.status_code == 401
    assert reuse_res.json()["error"]["code"] == "REVOKED_REFRESH_TOKEN"

    # Logout succeeds cleanly
    logout_res = await client.post("/api/v1/auth/logout")
    assert logout_res.status_code == 200
