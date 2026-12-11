from __future__ import annotations

import pytest


@pytest.mark.asyncio
async def test_open_workspace_bypass_creates_clinic_and_serves_routes(
    client, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("AUTH_BYPASS", "true")
    from app.core.config import get_settings

    get_settings.cache_clear()
    try:
        me_res = await client.get("/api/v1/auth/me")
        assert me_res.status_code == 200
        me_data = me_res.json()
        assert me_data["role"] == "admin"
        assert me_data["clinic"]["name"]

        patients_res = await client.get("/api/v1/patients")
        assert patients_res.status_code == 200
        assert patients_res.json()["items"] == []
    finally:
        get_settings.cache_clear()
