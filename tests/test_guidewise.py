from __future__ import annotations

from fastapi.testclient import TestClient

from backend.api.main import app
from backend.domain.models import WeightConfig
from backend.services.store import store


def test_60_student_12_faculty_allocation_and_edge_cases() -> None:
    store.reset_seed()
    client = TestClient(app)

    # 1. Full 60-student / 12-faculty allocation (57 available seats across F01..F11; F12 on sabbatical)
    res = client.post("/allocation/run")
    assert res.status_code == 200
    data = res.json()
    kpis = data["kpis"]
    assert kpis["total_students"] == 60
    assert kpis["total_faculty"] == 12
    assert kpis["allocated_count"] == 57
    assert kpis["unallocated_count"] == 3
    assert kpis["capacity_violations"] == 0
    assert kpis["duplicate_assignments"] == 0
    assert kpis["explainable_pct"] == 100.0
    assert kpis["workload_gini"] == 0.0
    assert data["traditional_comparison"]["greedy_allocated_count"] == 54

    # 2. F12 on sabbatical receives 0 students
    f12_wl = next(w for w in data["faculty_workloads"] if w["faculty_id"] == "F12")
    assert f12_wl["available"] is False
    assert f12_wl["assigned_count"] == 0

    # 3. Edge cases S055..S060
    by_id = {a["student_id"]: a for a in data["assignments"]}
    assert by_id["S055"]["unallocated_code"] == "DOMAIN_MISMATCH"
    assert by_id["S055"]["suggested_remedy"]
    assert by_id["S056"]["unallocated_code"] == "CAP_EXHAUSTED"
    assert by_id["S056"]["suggested_remedy"]
    assert by_id["S057"]["assigned_faculty_id"] is not None  # Rescued from F12 sabbatical
    assert by_id["S058"]["assigned_faculty_id"] is not None  # Popularity bias handled
    assert by_id["S059"]["unallocated_code"] == "DOMAIN_MISMATCH"  # Missing interests
    assert by_id["S060"]["assigned_faculty_id"] == "F09"  # Duplicate pref deduplicated

    # 4. What-if simulation: F01 unavailable -> F01 gets 0, original allocation preserved
    sim_unavail = client.post(
        "/simulation/run",
        json={"faculty_overrides": {"F01": {"available": False}}},
    ).json()
    sim_f01 = next(w for w in sim_unavail["faculty_workloads"] if w["faculty_id"] == "F01")
    assert sim_f01["assigned_count"] == 0
    orig_f01 = next(
        w for w in client.get("/allocation/results").json()["faculty_workloads"] if w["faculty_id"] == "F01"
    )
    assert orig_f01["assigned_count"] == 3

    # 5. Reproducibility -> identical inputs produce identical results
    run_1 = client.post("/allocation/run", json=WeightConfig().model_dump()).json()
    run_2 = client.post("/allocation/run", json=WeightConfig().model_dump()).json()
    assert {a["student_id"]: a["assigned_faculty_id"] for a in run_1["assignments"]} == {
        a["student_id"]: a["assigned_faculty_id"] for a in run_2["assignments"]
    }

    # 6. Override exceeding capacity must be rejected (BR-02)
    bad_override = client.post(
        "/allocation/override",
        json={"student_id": "S056", "faculty_id": "F01", "reason": "Test capacity guard"},
    )
    assert bad_override.status_code == 400

    # 7. Invalid CSV upload -> validation error
    bad_csv = client.post(
        "/students/bulk-csv",
        files={"file": ("bad.csv", b"wrong_col1,wrong_col2\n1,2\n", "text/csv")},
    )
    assert bad_csv.status_code == 400

    # 8. Live dynamic assessment submission for S056
    pkg = client.get("/assessments/S056?faculty_id=F01").json()
    sub = client.post(
        "/assessments/submit",
        json={
            "student_id": "S056",
            "faculty_id": "F01",
            "baseline_answers": [0, 0],
            "post_guidance_answers": [
                pkg["post_guidance_questions"][0]["correct_index"],
                pkg["post_guidance_questions"][1]["correct_index"],
            ],
            "transfer_answers": [
                pkg["transfer_questions"][0]["correct_index"],
                pkg["transfer_questions"][1]["correct_index"],
            ],
            "decision_answer": pkg["decision_question"]["correct_index"],
        },
    )
    assert sub.status_code == 200
    assert sub.json()["student"]["missing_evidence"] is False

    # 9. Assumptions & fixed-seed synthetic generator
    assert client.get("/system/assumptions").status_code == 200
    gen = client.post("/system/generate?count=3&seed=42")
    assert gen.status_code == 200 and gen.json()["generated"] == 3

    # 10. Reset restores clean 60-student / 12-faculty seed
    assert client.post("/system/reset").status_code == 200
