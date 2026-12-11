from __future__ import annotations

from httpx import AsyncClient


async def test_appointments_conflict_reschedule_and_audit_logs(
    client: AsyncClient, strong_password: str
) -> None:
    reg = await client.post(
        "/api/v1/auth/register-clinic",
        json={
            "clinic_name": "Calendar Clinic",
            "admin_name": "Chief Admin",
            "email": "admin.cal@test.org",
            "password": strong_password,
        },
    )
    admin_token = reg.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    doc_res = await client.post(
        "/api/v1/users",
        headers=admin_headers,
        json={
            "name": "Dr. Elena Vance",
            "email": "elena@test.org",
            "password": strong_password,
            "role": "doctor",
        },
    )
    assert doc_res.status_code == 201
    doctor_id = doc_res.json()["id"]

    pat_res = await client.post(
        "/api/v1/patients",
        headers=admin_headers,
        json={
            "name": "Samira Patel",
            "gender": "female",
            "date_of_birth": "1994-11-02",
            "city": "Chicago",
            "phone": "+1-312-555-0177",
        },
    )
    patient_id = pat_res.json()["id"]

    # Doctor list available
    docs_res = await client.get("/api/v1/appointments/doctors", headers=admin_headers)
    assert docs_res.status_code == 200
    assert any(d["id"] == doctor_id for d in docs_res.json())

    # Schedule first appointment
    a1 = await client.post(
        "/api/v1/appointments",
        headers=admin_headers,
        json={
            "patient_id": patient_id,
            "doctor_id": doctor_id,
            "start_time": "2026-12-15T10:00:00Z",
            "end_time": "2026-12-15T10:30:00Z",
            "reason": "Annual physical checkup",
        },
    )
    assert a1.status_code == 201
    appt_id = a1.json()["id"]

    # Overlapping appointment for same doctor -> 409 CONFLICT
    conflict = await client.post(
        "/api/v1/appointments",
        headers=admin_headers,
        json={
            "patient_id": patient_id,
            "doctor_id": doctor_id,
            "start_time": "2026-12-15T10:15:00Z",
            "end_time": "2026-12-15T10:45:00Z",
            "reason": "Follow-up consult",
        },
    )
    assert conflict.status_code == 409
    assert conflict.json()["error"]["code"] == "APPOINTMENT_CONFLICT"

    # Reschedule existing appointment without self-conflict
    upd = await client.put(
        f"/api/v1/appointments/{appt_id}",
        headers=admin_headers,
        json={
            "start_time": "2026-12-15T10:15:00Z",
            "end_time": "2026-12-15T10:45:00Z",
            "status": "completed",
        },
    )
    assert upd.status_code == 200
    assert upd.json()["status"] == "completed"

    # Range query returns appointment
    cal = await client.get(
        "/api/v1/appointments?start_from=2026-12-15T00:00:00Z&end_to=2026-12-16T00:00:00Z",
        headers=admin_headers,
    )
    assert cal.status_code == 200
    assert cal.json()["meta"]["total"] == 1

    # Audit logs accessible by admin
    audit_res = await client.get("/api/v1/audit-logs?entity=appointment", headers=admin_headers)
    assert audit_res.status_code == 200
    assert audit_res.json()["meta"]["total"] >= 2

    # Doctor cannot view admin audit logs -> 403
    doc_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "elena@test.org", "password": strong_password},
    )
    doc_headers = {"Authorization": f"Bearer {doc_login.json()['access_token']}"}
    assert (await client.get("/api/v1/audit-logs", headers=doc_headers)).status_code == 403
