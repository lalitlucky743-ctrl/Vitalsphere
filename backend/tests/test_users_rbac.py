from __future__ import annotations

from httpx import AsyncClient


async def test_only_admin_can_manage_clinic_users(
    client: AsyncClient,
    strong_password: str,
) -> None:
    reg = await client.post(
        "/api/v1/auth/register-clinic",
        json={
            "clinic_name": "RBAC Clinic",
            "admin_name": "Chief Admin",
            "email": "chief@rbac.test",
            "password": strong_password,
        },
    )
    admin_token = reg.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    doc_res = await client.post(
        "/api/v1/users",
        headers=admin_headers,
        json={
            "name": "Dr. House",
            "email": "doctor@rbac.test",
            "password": strong_password,
            "role": "doctor",
        },
    )
    assert doc_res.status_code == 201
    doc_id = doc_res.json()["id"]

    # List users works for admin
    list_res = await client.get("/api/v1/users", headers=admin_headers)
    assert list_res.status_code == 200
    assert list_res.json()["meta"]["total"] == 2

    # Update user role/status works for admin
    upd_res = await client.put(
        f"/api/v1/users/{doc_id}",
        headers=admin_headers,
        json={"name": "Dr. Gregory House"},
    )
    assert upd_res.status_code == 200
    assert upd_res.json()["name"] == "Dr. Gregory House"

    # Doctor cannot list or create users -> 403
    doc_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "doctor@rbac.test", "password": strong_password},
    )
    doc_headers = {"Authorization": f"Bearer {doc_login.json()['access_token']}"}
    assert (await client.get("/api/v1/users", headers=doc_headers)).status_code == 403
    assert (
        await client.post(
            "/api/v1/users",
            headers=doc_headers,
            json={
                "name": "Unauthorized Nurse",
                "email": "unauth@rbac.test",
                "password": strong_password,
                "role": "nurse",
            },
        )
    ).status_code == 403
