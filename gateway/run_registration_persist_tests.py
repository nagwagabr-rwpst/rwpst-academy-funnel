#!/usr/bin/env python3
"""Client + contract tests: no unlock without persisted registration proof.

Does not call Google, does not write Sheets, does not use real customer data.
"""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TRAINING_JS = (ROOT / "scripts" / "training.js").read_text(encoding="utf-8")
CODE_GS = (ROOT / "gateway" / "Code.gs").read_text(encoding="utf-8")
LIVE_SNAP = (ROOT / "gateway" / "Code.gs.live-snapshot.txt").read_text(encoding="utf-8")
SA_INDEX = (ROOT / "sa" / "index.html").read_text(encoding="utf-8")


def check(name: str, ok: bool, detail=None) -> dict:
    return {"name": name, "pass": bool(ok), "detail": detail}


def is_persisted_registration(reg: dict | None) -> bool:
    """Mirrors scripts/training.js isPersistedRegistration."""
    return bool(
        reg
        and reg.get("ok") is True
        and reg.get("grantToken")
        and reg.get("grantId")
        and reg.get("registrationSaved") is True
        and reg.get("saveStatus") == "complete"
        and reg.get("status") == "active"
        and reg.get("spike") is not True
    )


def main() -> int:
    results: list[dict] = []

    results.append(
        check(
            "training.js defines isPersistedRegistration",
            "function isPersistedRegistration" in TRAINING_JS
            and "registrationSaved === true" in TRAINING_JS
            and 'saveStatus === "complete"' in TRAINING_JS,
        )
    )
    results.append(
        check(
            "register flow requires isPersistedRegistration before saveGrant",
            TRAINING_JS.find("isPersistedRegistration(reg)")
            < TRAINING_JS.find("saveGrantForTrack(track,"),
        )
    )
    results.append(
        check(
            "unlock still requires verify ok+allowed after persist",
            "verified.ok && verified.allowed === true" in TRAINING_JS
            and "unlockWithVerifiedGrant" in TRAINING_JS,
        )
    )
    results.append(
        check(
            "Code.gs emits registrationSaved + saveStatus on success helper",
            "registrationSaved: true" in CODE_GS
            and "saveStatus: SAVE_STATUS_COMPLETE" in CODE_GS
            and "function registrationSuccessPayload_" in CODE_GS
            and "SpreadsheetApp.flush()" in CODE_GS,
        )
    )
    results.append(
        check(
            "live snapshot is still Spike (no sheet append) — deploy required",
            "ScriptProperties_not_production_sheet" in LIVE_SNAP
            and "appendRegistrationRow_" not in LIVE_SNAP
            and "registrationSaved" not in LIVE_SNAP,
        )
    )

    spike_ok = {
        "ok": True,
        "grantToken": "fake.token",
        "grantId": "g-spike",
        "status": "active",
        "spike": True,
        "storage": "ScriptProperties_not_production_sheet",
    }
    results.append(
        check(
            "Spike ok+token must NOT unlock (no registrationSaved)",
            not is_persisted_registration(spike_ok),
            spike_ok,
        )
    )

    partial_ok = {
        "ok": True,
        "grantToken": "fake.token",
        "grantId": "g1",
        "status": "active",
    }
    results.append(
        check(
            "ok+token without sheet proof must NOT unlock",
            not is_persisted_registration(partial_ok),
            partial_ok,
        )
    )

    production_ok = {
        "ok": True,
        "grantToken": "prod.token",
        "grantId": "g-prod",
        "status": "active",
        "registrationSaved": True,
        "saveStatus": "complete",
    }
    results.append(
        check(
            "production sheet-proof response is accepted by client gate",
            is_persisted_registration(production_ok),
            production_ok,
        )
    )

    results.append(
        check(
            "failed save still has null token contract in Code.gs",
            "grantToken: null" in CODE_GS and "error: 'save_failed'" in CODE_GS,
        )
    )

    drive_ids = re.findall(
        r"drive\.google\.com/file/d/([A-Za-z0-9_-]+)/preview", SA_INDEX
    )
    results.append(
        check(
            "sa/index.html uses current Drive intro File ID",
            drive_ids == ["1qkKuQHaDljhDs0ddurbgs7H5Xen9-m--"],
            drive_ids,
        )
    )
    results.append(
        check(
            "sa/index.html does not embed local course-intro.mp4 in hero",
            "course-intro.mp4" not in SA_INDEX,
        )
    )
    results.append(
        check(
            "FAQ product identity uses AI Skills course name",
            "AI Skills for Work, Creation & Income Opportunities" in SA_INDEX
            and "مهارات الذكاء الاصطناعي للعمل والإبداع وصناعة فرص الدخل" in SA_INDEX,
        )
    )

    passed = sum(1 for r in results if r["pass"])
    failed = len(results) - passed
    print("=" * 72)
    print("Registration persist + client unlock gate tests")
    print("=" * 72)
    for r in results:
        mark = "PASS" if r["pass"] else "FAIL"
        print(f"[{mark}] {r['name']}")
        if r.get("detail") is not None and not r["pass"]:
            print(f"       detail={r['detail']!r}")
    print("-" * 72)
    print(f"{passed}/{len(results)} passed, {failed} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
