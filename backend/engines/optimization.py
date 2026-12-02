from __future__ import annotations

from typing import Dict, List, Optional, Tuple
import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp

from backend.domain.models import Faculty, PairwiseCompatibility, Student


def solve_fair_allocation(
    students: List[Student],
    faculty_list: List[Faculty],
    matrix: List[PairwiseCompatibility],
    use_hybrid: bool = True,
    workload_balance_weight: float = 18.0,
    min_score_threshold: float = 55.0,
) -> Dict[str, Optional[str]]:
    """
    Solve capacity-constrained, fairness-aware student-faculty allocation via SciPy MILP.

    Hard constraints:
    - BR-01 / BR-06: At most 1 faculty guide per student
    - BR-02 / BR-03: Faculty assigned <= max_capacity (and available == True)
    - BR-04 / BR-05: Only eligible pairs (domain + schedule) are considered

    Soft objectives:
    - Maximize total allocated students
    - Maximize overall compatibility (hybrid_score or profile_score)
    - Balance faculty workload utilization (minimize max utilization ratio)
    - Deterministic tie-breaking via preference rank & faculty order
    """
    if not students or not faculty_list:
        return {s.student_id: None for s in students}

    pair_lookup: Dict[Tuple[str, str], PairwiseCompatibility] = {
        (p.student_id, p.faculty_id): p for p in matrix
    }

    # Build list of eligible (student_idx, faculty_idx) variables
    eligible_pairs: List[Tuple[int, int]] = []
    for si, s in enumerate(students):
        for fi, f in enumerate(faculty_list):
            p = pair_lookup.get((s.student_id, f.faculty_id))
            if p is not None and p.eligible and f.available and f.max_capacity > 0:
                eligible_pairs.append((si, fi))

    if not eligible_pairs:
        return {s.student_id: None for s in students}

    n_vars = len(eligible_pairs)
    # Last variable is u_max (max faculty utilization ratio in [0, 1])
    total_vars = n_vars + 1
    u_idx = n_vars

    # Objective coefficients (scipy.optimize.milp MINIMIZES c @ x)
    c = np.zeros(total_vars, dtype=float)
    for k, (si, fi) in enumerate(eligible_pairs):
        s = students[si]
        f = faculty_list[fi]
        p = pair_lookup[(s.student_id, f.faculty_id)]
        score = p.hybrid_score if use_hybrid else p.profile_score

        # Minimum-guarantee quality floor: heavily penalize assignments below threshold when better options exist
        floor_penalty = -500.0 if score < min_score_threshold else 0.0
        # Mutual preference bonus when faculty explicitly accepted/prioritized this student
        fac_pref_bonus = 8.0 if s.student_id in f.preferred_students else 0.0

        # Deterministic tie-breaker: preference rank + small index epsilon
        if f.faculty_id in s.ranked_preferences:
            pref_bonus = max(0.0, 0.5 - 0.1 * s.ranked_preferences.index(f.faculty_id))
        else:
            pref_bonus = 0.0
        tie_break = pref_bonus - (fi * 1e-4) - (si * 1e-6)

        # Maximize (1000 + score + fac_pref_bonus + floor_penalty + tie_break) => minimize negative
        c[k] = -(1000.0 + score + fac_pref_bonus + floor_penalty + tie_break)

    # Penalize max utilization ratio to balance workload across faculty
    c[u_idx] = workload_balance_weight

    # Constraints
    rows: List[np.ndarray] = []
    ub: List[float] = []
    lb: List[float] = []

    # 1. At most 1 guide per student: sum_j x_{ij} <= 1
    for si in range(len(students)):
        row = np.zeros(total_vars, dtype=float)
        has_var = False
        for k, (s_idx, _) in enumerate(eligible_pairs):
            if s_idx == si:
                row[k] = 1.0
                has_var = True
        if has_var:
            rows.append(row)
            lb.append(-np.inf)
            ub.append(1.0)

    # 2. Faculty capacity limits: sum_i x_{ij} <= cap_j
    # 3. Utilization link: (1 / cap_j) * sum_i x_{ij} - u_max <= 0
    for fi, f in enumerate(faculty_list):
        if not f.available or f.max_capacity <= 0:
            continue
        cap_row = np.zeros(total_vars, dtype=float)
        util_row = np.zeros(total_vars, dtype=float)
        has_var = False
        for k, (_, f_idx) in enumerate(eligible_pairs):
            if f_idx == fi:
                cap_row[k] = 1.0
                util_row[k] = 1.0 / float(f.max_capacity)
                has_var = True
        if has_var:
            rows.append(cap_row)
            lb.append(-np.inf)
            ub.append(float(f.max_capacity))

            util_row[u_idx] = -1.0
            rows.append(util_row)
            lb.append(-np.inf)
            ub.append(0.0)

    A = np.vstack(rows)
    constraints = LinearConstraint(A, lb, ub)

    integrality = np.ones(total_vars, dtype=int)
    integrality[u_idx] = 0  # u_max is continuous

    var_lb = np.zeros(total_vars, dtype=float)
    var_ub = np.ones(total_vars, dtype=float)
    bounds = Bounds(var_lb, var_ub)

    res = milp(c=c, integrality=integrality, bounds=bounds, constraints=constraints)

    assignments: Dict[str, Optional[str]] = {s.student_id: None for s in students}
    if res.success and res.x is not None:
        for k, (si, fi) in enumerate(eligible_pairs):
            if res.x[k] > 0.5:
                assignments[students[si].student_id] = faculty_list[fi].faculty_id

    return assignments


def solve_greedy_allocation(
    students: List[Student],
    faculty_list: List[Faculty],
    matrix: List[PairwiseCompatibility],
) -> Dict[str, Optional[str]]:
    """
    Greedy baseline: sort eligible (student, faculty) pairs by hybrid_score descending
    and assign first-come-first-served within capacity. Used to benchmark MILP fairness.
    """
    remaining_cap = {
        f.faculty_id: (f.max_capacity if f.available else 0) for f in faculty_list
    }
    assignments: Dict[str, Optional[str]] = {s.student_id: None for s in students}
    eligible_sorted = sorted(
        [p for p in matrix if p.eligible],
        key=lambda x: x.hybrid_score,
        reverse=True,
    )
    for p in eligible_sorted:
        if assignments[p.student_id] is not None:
            continue
        if remaining_cap.get(p.faculty_id, 0) > 0:
            assignments[p.student_id] = p.faculty_id
            remaining_cap[p.faculty_id] -= 1
    return assignments
