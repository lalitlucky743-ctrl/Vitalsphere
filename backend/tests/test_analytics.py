from __future__ import annotations

from httpx import AsyncClient


async def test_analytics_sql_aggregations_filters_and_tenancy(
    client: AsyncClient, strong_password: str
) -> None:
    reg_a = await client.post(
        "/api/v1/auth/register-clinic",
        json={
            "clinic_name": "Analytics Clinic A",
            "admin_name": "Admin A",
            "email": "analytics.a@test.org",
            "password": strong_password,
        },
    )
    headers_a = {"Authorization": f"Bearer {reg_a.json()['access_token']}"}

    reg_b = await client.post(
        "/api/v1/auth/register-clinic",
        json={
            "clinic_name": "Analytics Clinic B",
            "admin_name": "Admin B",
            "email": "analytics.b@test.org",
            "password": strong_password,
        },
    )
    headers_b = {"Authorization": f"Bearer {reg_b.json()['access_token']}"}

    p1 = await client.post(
        "/api/v1/patients",
        headers=headers_a,
        json={
            "name": "Patient One",
            "gender": "female",
            "date_of_birth": "1992-04-10",
            "city": "Seattle",
            "phone": "+1-206-555-0111",
            "height_m": 1.65,
            "weight_kg": 60.0,
        },
    )
    p2 = await client.post(
        "/api/v1/patients",
        headers=headers_a,
        json={
            "name": "Patient Two",
            "gender": "male",
            "date_of_birth": "1975-09-20",
            "city": "Portland",
            "phone": "+1-503-555-0122",
            "height_m": 1.80,
            "weight_kg": 90.0,
        },
    )
    p1_id = p1.json()["id"]
    p2_id = p2.json()["id"]

    await client.post(
        f"/api/v1/patients/{p1_id}/vitals",
        headers=headers_a,
        json={"systolic": 118, "diastolic": 76, "heart_rate": 70},
    )
    await client.post(
        f"/api/v1/patients/{p2_id}/vitals",
        headers=headers_a,
        json={"systolic": 132, "diastolic": 84, "heart_rate": 80},
    )

    overview = await client.get("/api/v1/analytics/overview", headers=headers_a)
    assert overview.status_code == 200
    ov = overview.json()
    assert ov["total_patients"] == 2
    assert ov["total_vitals_readings"] == 2
    assert ov["average_heart_rate"] == 75.0
    assert ov["average_bmi"] is not None

    demo = await client.get("/api/v1/analytics/demographics?city=Seattle", headers=headers_a)
    assert demo.status_code == 200
    d = demo.json()
    assert d["by_city"] == [{"label": "Seattle", "count": 1}]
    assert d["by_gender"] == [{"label": "female", "count": 1}]

    trends = await client.get("/api/v1/analytics/vitals-trends", headers=headers_a)
    assert trends.status_code == 200
    assert len(trends.json()["series"]) == 1
    assert trends.json()["series"][0]["reading_count"] == 2

    # Clinic B remains completely isolated
    b_overview = await client.get("/api/v1/analytics/overview", headers=headers_b)
    assert b_overview.status_code == 200
    assert b_overview.json()["total_patients"] == 0
    assert b_overview.json()["total_vitals_readings"] == 0
