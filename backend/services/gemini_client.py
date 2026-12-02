from __future__ import annotations

import json
import os
from pathlib import Path
import re
from typing import Dict, List, Optional, Tuple
import httpx

from backend.domain.models import AllocationExplanation, Faculty, SimulationRequest, WeightConfig

ENV_FILE = Path(__file__).resolve().parent.parent.parent / ".env"
_EMBEDDING_CACHE: Dict[str, List[float]] = {}


def _get_gemini_config() -> Tuple[str, str]:
    """Read GEMINI_API_KEY and GEMINI_MODEL from environment or .env file."""
    env_vars: Dict[str, str] = {}
    if ENV_FILE.exists():
        for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            env_vars[k.strip()] = v.strip().strip('"').strip("'")

    api_key = os.environ.get("GEMINI_API_KEY") or env_vars.get("GEMINI_API_KEY", "")
    model = os.environ.get("GEMINI_MODEL") or env_vars.get("GEMINI_MODEL") or "gemini-2.5-flash"
    return api_key, model


def is_gemini_configured() -> bool:
    api_key, _ = _get_gemini_config()
    return bool(api_key and api_key != "your_gemini_api_key_here")


def get_text_embeddings(texts: List[str]) -> Dict[str, List[float]]:
    """Batch-embed unique non-empty texts via gemini-embedding-001 with in-memory caching."""
    unique = [t.strip() for t in dict.fromkeys(texts) if t and t.strip()]
    missing = [t for t in unique if t not in _EMBEDDING_CACHE]
    api_key, _ = _get_gemini_config()

    if missing and api_key and api_key != "your_gemini_api_key_here":
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents?key={api_key}"
        # Batch in chunks of 80
        for i in range(0, len(missing), 80):
            chunk = missing[i : i + 80]
            requests_payload = [
                {
                    "model": "models/gemini-embedding-001",
                    "content": {"parts": [{"text": txt}]},
                }
                for txt in chunk
            ]
            try:
                resp = httpx.post(url, json={"requests": requests_payload}, timeout=20.0)
                resp.raise_for_status()
                embs = resp.json().get("embeddings", [])
                for txt, emb in zip(chunk, embs):
                    vals = emb.get("values")
                    if vals:
                        _EMBEDDING_CACHE[txt] = vals
            except Exception:
                break

    return {t: _EMBEDDING_CACHE[t] for t in unique if t in _EMBEDDING_CACHE}


def _call_gemini(prompt: str, response_mime_type: str = "text/plain") -> Optional[str]:
    api_key, model = _get_gemini_config()
    if not api_key or api_key == "your_gemini_api_key_here":
        return None
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": response_mime_type,
        },
    }
    try:
        resp = httpx.post(url, json=payload, timeout=15.0)
        resp.raise_for_status()
        data = resp.json()
        return data["candidates"][0]["content"]["parts"][0]["text"]
    except Exception:
        return None


def generate_ai_explanation(exp: AllocationExplanation) -> Dict[str, object]:
    """Generate a grounded natural-language explanation using Gemini, with deterministic fallback."""
    context = {
        "student_id": exp.student_id,
        "student_name": exp.student_name,
        "assigned_faculty_id": exp.assigned_faculty_id,
        "assigned_faculty_name": exp.assigned_faculty_name,
        "hybrid_score": exp.hybrid_score,
        "profile_score": exp.profile_score,
        "evidence_score": exp.evidence_score,
        "preference_rank": exp.preference_rank,
        "competency_gaps": exp.competency_gaps,
        "alternatives": exp.alternatives,
        "unallocated_code": exp.unallocated_code,
        "unallocated_reason": exp.unallocated_reason,
        "suggested_remedy": exp.suggested_remedy,
    }
    prompt = (
        "You are GuideWise AI's Explainable Allocation Assistant. "
        "Write a concise 2-3 sentence academic explanation grounded ONLY in the JSON facts below. "
        "Do NOT invent any numbers, names, or claims not present in the JSON.\n\n"
        f"FACTS:\n{json.dumps(context, indent=2)}"
    )
    ai_text = _call_gemini(prompt)
    if ai_text:
        return {"source": "gemini", "explanation": ai_text.strip()}
    return {
        "source": "deterministic_fallback",
        "explanation": exp.unallocated_reason or exp.reason_for_allocation,
    }


def parse_nl_what_if(
    query: str,
    faculty_list: List[Faculty],
    current_weights: WeightConfig,
) -> Tuple[SimulationRequest, str]:
    """Parse a natural-language what-if scenario into a SimulationRequest via Gemini (with regex fallback)."""
    fac_summary = [
        {"faculty_id": f.faculty_id, "name": f.name, "max_capacity": f.max_capacity, "available": f.available}
        for f in faculty_list
    ]
    prompt = (
        "Convert the user's what-if simulation request into JSON matching this exact schema:\n"
        '{"profile_weight": float (0.0-1.0), "evidence_weight": float (0.0-1.0), '
        '"faculty_overrides": {"FACULTY_ID": {"available": bool, "max_capacity": int}}}\n'
        f"Available faculty:\n{json.dumps(fac_summary)}\n"
        f"Current weights: profile={current_weights.profile_weight}, evidence={current_weights.evidence_weight}\n"
        f"User query: {query}"
    )
    raw = _call_gemini(prompt, response_mime_type="application/json")
    if raw:
        try:
            parsed = json.loads(raw)
            pw = float(parsed.get("profile_weight", current_weights.profile_weight))
            ew = float(parsed.get("evidence_weight", 1.0 - pw))
            w = current_weights.model_copy(update={"profile_weight": pw, "evidence_weight": ew})
            return (
                SimulationRequest(
                    weights=w,
                    faculty_overrides=parsed.get("faculty_overrides", {}),
                ),
                "gemini",
            )
        except Exception:
            pass

    # Deterministic fallback parser when GEMINI_API_KEY is not set or fails
    q_low = query.lower()
    overrides: Dict[str, Dict[str, object]] = {}
    for f in faculty_list:
        if f.faculty_id.lower() in q_low or f.name.lower().split()[-1] in q_low:
            if any(word in q_low for word in ["leave", "unavailable", "sabbatical", "remove", "off"]):
                overrides[f.faculty_id] = {"available": False}
            cap_match = re.search(r"(?:cap|capacity|seats?)\s*(?:to|=)?\s*(\d+)", q_low)
            if cap_match:
                overrides[f.faculty_id] = {
                    **overrides.get(f.faculty_id, {}),
                    "max_capacity": int(cap_match.group(1)),
                }
    w = current_weights
    split_match = re.search(r"(\d+)\s*[/:\-]\s*(\d+)", q_low)
    if split_match:
        a, b = int(split_match.group(1)), int(split_match.group(2))
        if a + b == 100:
            w = current_weights.model_copy(
                update={"profile_weight": round(a / 100.0, 2), "evidence_weight": round(b / 100.0, 2)}
            )
    return SimulationRequest(weights=w, faculty_overrides=overrides), "deterministic_fallback"
