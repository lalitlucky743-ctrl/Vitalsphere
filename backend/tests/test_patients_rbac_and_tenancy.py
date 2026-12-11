from __future__ import annotations

from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit_log import AuditLog


async def _register_clinic(
    client: AsyncClient,
    *,
    clinic_name: str,
    admin_name: str,
    email: str,
    password: str,
) -> str:
    res = await client.post(
        "/api/v1/auth/register-clinic",
        json={
            "clinic_name": clinic_name,
            "admin_name": admin_name,
            "email": email,
            "password": password,
        },
    )
    assert res.status_code == 201
    return res.json()["access_token"]


async def test_patients_crud_search_filter_sort_pagination_and_csv(
    client: AsyncClient,
    db_session: AsyncSession,
    strong_password: str,
) -> None:
    token = await _register_clinic(
        client,
        clinic_name="Metro Health",
        admin_name="Admin Metro",
        email="admin@metro.test",
        password=strong_password,
    )
    headers = {"Authorization": f"Bearer {token}"}

    p1 = await client.post(
        "/api/v1/patients",
        headers=headers,
        json={
            "name": "Alice Carter",
            "gender": "female",
            "date_of_birth": "1990-05-12",
            "city": "Seattle",
            "phone": "+1-206-555-0101",
            "height_m": 1.68,
            "weight_kg": 62.0,
            "emergency_contact": {
                "name": "Bob Carter",
                "relationship": "Spouse",
                "phone": "+1-206-555-0102",
            },
        },
    )
    assert p1.status_code == 201
    p1_data = p1.json()
    assert p1_data["code"] == "P001"
    assert p1_data["bmi"] == 21.97
    assert p1_data["age"] > 30

    p2 = await client.post(
        "/api/v1/patients",
        headers=headers,
        json={
            "name": "=Malicious Formula",
            "gender": "male",
            "date_of_birth": "1985-02-20",
            "city": "Portland",
            "phone": "+1-503-555-0199",
            "height_m": 1.80,
            "weight_kg": 81.0,
        },
    )
    assert p2.status_code == 201
    assert p2.json()["code"] == "P002"

    # Filter & pagination
    list_res = await client.get(
        "/api/v1/patients?city=Seattle&page=1&page_size=10",
        headers=headers,
    )
    assert list_res.status_code == 200
    assert list_res.json()["meta"]["total"] == 1
    assert list_res.json()["items"][0]["name"] == "Alice Carter"

    # Search & sort
    search_res = await client.get(
        "/api/v1/patients?search=P002&sort_by=code&sort_dir=asc",
        headers=headers,
    )
    assert search_res.status_code == 200
    assert search_res.json()["meta"]["total"] == 1

    # Update
    upd_res = await client.put(
        f"/api/v1/patients/{p1_data['id']}",
        headers=headers,
        json={"city": "Bellevue"},
    )
    assert upd_res.status_code == 200
    assert upd_res.json()["city"] == "Bellevue"

    # CSV export neutralizes formula injection
    csv_res = await client.get("/api/v1/patients/export.csv", headers=headers)
    assert csv_res.status_code == 200
    assert "'=Malicious Formula" in csv_res.text

    # Soft delete & restore
    del_res = await client.delete(f"/api/v1/patients/{p1_data['id']}", headers=headers)
    assert del_res.status_code == 200

    after_del = await client.get("/api/v1/patients", headers=headers)
    assert after_del.json()["meta"]["total"] == 1

    restore_res = await client.post(
        f"/api/v1/patients/{p1_data['id']}/restore", headers=headers
    )
    assert restore_res.status_code == 200
    after_restore = await client.get("/api/v1/patients", headers=headers)
    assert after_restore.json()["meta"]["total"] == 2

    # Verify audit logs recorded
    logs = (await db_session.execute(select(AuditLog))).scalars().all()
    actions = {log.action for log in logs}
    assert {"REGISTER_CLINIC", "CREATE", "UPDATE", "EXPORT", "DELETE", "RESTORE"}.issubset(
        actions
    )


async def test_multi_tenant_isolation_and_nurse_delete_forbidden(
    client: AsyncClient,
    strong_password: str,
) -> None:
    clinic_a_admin = await _register_clinic(
        client,
        clinic_name="Clinic A",
        admin_name="Admin A",
        email="admin.a@clinic.test",
        password=strong_password,
    )
    clinic_b_admin = await _register_clinic(
        client,
        clinic_name="Clinic B",
        admin_name="Admin B",
        email="admin.b@clinic.test",
        password=strong_password,
    )

    # Create nurse in Clinic A
    nurse_res = await client.post(
        "/api/v1/users",
        headers={"Authorization": f"Bearer {clinic_a_admin}"},
        json={
            "name": "Nurse Joy",
            "email": "nurse.a@clinic.test",
            "password": strong_password,
            "role": "nurse",
        },
    )
    assert nurse_res.status_code == 201

    nurse_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "nurse.a@clinic.test", "password": strong_password},
    )
    nurse_token = nurse_login.json()["access_token"]

    # Create patient in Clinic A
    pat_res = await client.post(
        "/api/v1/patients",
        headers={"Authorization": f"Bearer {clinic_a_admin}"},
        json={
            "name": "Tenant A Patient",
            "gender": "female",
            "date_of_birth": "1992-08-15",
            "city": "Austin",
            "phone": "+1-512-555-0144",
        },
    )
    assert pat_res.status_code == 201
    patient_id = pat_res.json()["id"]

    # Nurse cannot delete patients -> 403
    nurse_del = await client.delete(
        f"/api/v1/patients/{patient_id}",
        headers={"Authorization": f"Bearer {nurse_token}"},
    )
    assert nurse_del.status_code == 403
    assert nurse_del.json()["error"]["code"] == "FORBIDDEN"

    # Clinic B admin cannot view, update, delete, or list Clinic A patient
    b_headers = {"Authorization": f"Bearer {clinic_b_admin}"}
    assert (await client.get(f"/api/v1/patients/{patient_id}", headers=b_headers)).status_code == 404
    assert (
        await client.put(
            f"/api/v1/patients/{patient_id}",
            headers=b_headers,
            json={"city": "Dallas"},
        )
    ).status_code == 404
    assert (await client.delete(f"/api/v1/patients/{patient_id}", headers=b_headers)).status_code == 404

    b_list = await client.get("/api/v1/patients", headers=b_headers)
    assert b_list.status_code == 200
    assert b_list.json()["meta"]["total"] == 0
