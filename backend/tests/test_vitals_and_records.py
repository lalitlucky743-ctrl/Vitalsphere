from __future__ import annotations

from httpx import AsyncClient


async def _setup_clinic_and_patient(
    client: AsyncClient,
    *,
    email: str,
    clinic_name: str,
    password: str,
) -> tuple[str, str]:
    reg = await client.post(
        "/api/v1/auth/register-clinic",
        json={
            "clinic_name": clinic_name,
            "admin_name": "Admin User",
            "email": email,
            "password": password,
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]

    pat = await client.post(
        "/api/v1/patients",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "name": "Jordan Miles",
            "gender": "male",
            "date_of_birth": "1988-03-14",
            "city": "Boston",
            "phone": "+1-617-555-0188",
            "height_m": 1.78,
            "weight_kg": 76.0,
        },
    )
    assert pat.status_code == 201
    return token, pat.json()["id"]


async def test_vitals_and_records_crud_rbac_and_isolation(
    client: AsyncClient, strong_password: str
) -> None:
    token_a, patient_a = await _setup_clinic_and_patient(
        client,
        email="clinic.a.vitals@test.org",
        clinic_name="Vitals Clinic A",
        password=strong_password,
    )
    token_b, _ = await _setup_clinic_and_patient(
        client,
        email="clinic.b.vitals@test.org",
        clinic_name="Vitals Clinic B",
        password=strong_password,
    )

    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # Add vitals reading
    v_res = await client.post(
        f"/api/v1/patients/{patient_a}/vitals",
        headers=headers_a,
        json={
            "systolic": 122,
            "diastolic": 78,
            "heart_rate": 68,
            "cholesterol": 182.0,
            "blood_sugar": 94.0,
            "weight_kg": 76.2,
        },
    )
    assert v_res.status_code == 201
    assert v_res.json()["heart_rate"] == 68

    # Invalid BP (systolic <= diastolic) rejected
    bad_v = await client.post(
        f"/api/v1/patients/{patient_a}/vitals",
        headers=headers_a,
        json={"systolic": 80, "diastolic": 90},
    )
    assert bad_v.status_code == 422

    # List vitals
    v_list = await client.get(f"/api/v1/patients/{patient_a}/vitals", headers=headers_a)
    assert v_list.status_code == 200
    assert len(v_list.json()) == 1

    # Clinic B cannot read or write Clinic A patient vitals
    assert (
        await client.get(f"/api/v1/patients/{patient_a}/vitals", headers=headers_b)
    ).status_code == 404

    # Medical records CRUD
    rec_res = await client.post(
        f"/api/v1/patients/{patient_a}/records",
        headers=headers_a,
        json={
            "type": "allergy",
            "title": "Penicillin",
            "notes": "Mild urticaria reported in 2019",
            "started_at": "2019-06-01",
        },
    )
    assert rec_res.status_code == 201
    rec_id = rec_res.json()["id"]

    rec_list = await client.get(
        f"/api/v1/patients/{patient_a}/records?type=allergy", headers=headers_a
    )
    assert rec_list.status_code == 200
    assert len(rec_list.json()) == 1

    # Nurse cannot delete medical records -> 403
    await client.post(
        "/api/v1/users",
        headers=headers_a,
        json={
            "name": "Nurse Pat",
            "email": "nurse.vitals@test.org",
            "password": strong_password,
            "role": "nurse",
        },
    )
    nurse_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "nurse.vitals@test.org", "password": strong_password},
    )
    nurse_headers = {"Authorization": f"Bearer {nurse_login.json()['access_token']}"}
    assert (
        await client.delete(
            f"/api/v1/patients/{patient_a}/records/{rec_id}", headers=nurse_headers
        )
    ).status_code == 403

    # Admin deletes record
    del_rec = await client.delete(
        f"/api/v1/patients/{patient_a}/records/{rec_id}", headers=headers_a
    )
    assert del_rec.status_code == 200
