#!/usr/bin/env python3
"""Meta Pixel + free-training Lead gate contracts (local, no network to Meta)."""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SA_CONFIG = (ROOT / "sa" / "config.js").read_text(encoding="utf-8")
EG_CONFIG = (ROOT / "scripts" / "config.js").read_text(encoding="utf-8")
TRAINING_JS = (ROOT / "scripts" / "training.js").read_text(encoding="utf-8")
MAIN_JS = (ROOT / "scripts" / "main.js").read_text(encoding="utf-8")
HUB = (ROOT / "sa" / "training" / "index.html").read_text(encoding="utf-8")
TRACK_A = (ROOT / "sa" / "training" / "track-a" / "index.html").read_text(encoding="utf-8")
TRACK_B = (ROOT / "sa" / "training" / "track-b" / "index.html").read_text(encoding="utf-8")

PIXEL_ID = "1449816490649245"


def check(name: str, ok: bool, detail=None) -> dict:
    return {"name": name, "pass": bool(ok), "detail": detail}


def is_persisted(reg: dict | None) -> bool:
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


def should_report_lead(reg: dict | None, verified: dict | None, sent: set[str]) -> bool:
    if not is_persisted(reg):
        return False
    if not (verified and verified.get("ok") is True and verified.get("allowed") is True):
        return False
    if reg.get("reused") is True:
        return False
    grant_id = str(reg.get("grantId") or (verified or {}).get("grantId") or "")
    if not grant_id or grant_id in sent:
        return False
    return True


def main() -> int:
    results: list[dict] = []

    results.append(
        check(
            "SA config has confirmed Pixel ID",
            f'metaPixelId: "{PIXEL_ID}"' in SA_CONFIG,
        )
    )
    results.append(
        check(
            "Egypt config Pixel remains empty",
            re.search(r'metaPixelId:\s*""', EG_CONFIG) is not None,
        )
    )
    results.append(
        check(
            "training hub loads sa/config.js before training.js",
            HUB.find('src="../config.js"') < HUB.find("training.js")
            and 'src="../config.js"' in HUB,
        )
    )
    results.append(
        check(
            "track-a loads sa/config.js",
            'src="../../config.js"' in TRACK_A
            and TRACK_A.find("config.js") < TRACK_A.find("training.js"),
        )
    )
    results.append(
        check(
            "track-b loads sa/config.js",
            'src="../../config.js"' in TRACK_B
            and TRACK_B.find("config.js") < TRACK_B.find("training.js"),
        )
    )
    results.append(
        check(
            "training.js loads Pixel + PageView helper",
            "function loadTrainingPixel" in TRAINING_JS
            and 'fbq("track", "PageView")' in TRAINING_JS
            and "connect.facebook.net/en_US/fbevents.js" in TRAINING_JS,
        )
    )
    results.append(
        check(
            "Lead helper exists and skips PII fields",
            "function reportRegistrationLead" in TRAINING_JS
            and "function shouldReportRegistrationLead" in TRAINING_JS
            and "fullName" not in TRAINING_JS[TRAINING_JS.find("reportRegistrationLead") : TRAINING_JS.find("reportRegistrationLead") + 500]
            and "whatsapp" not in TRAINING_JS[TRAINING_JS.find("reportRegistrationLead") : TRAINING_JS.find("reportRegistrationLead") + 500]
            and 'content_category: "free_training_registration"' in TRAINING_JS,
        )
    )
    register_handler = TRAINING_JS[
        TRAINING_JS.find("gatewayPost(registerBody)") : TRAINING_JS.find(
            "errorMessageFor(\"network_error\")"
        )
    ]
    results.append(
        check(
            "Lead fires only after verify in register success path",
            "reportRegistrationLead(reg, verified)" in register_handler
            and register_handler.find("verified.ok && verified.allowed === true")
            < register_handler.find("reportRegistrationLead(reg, verified)")
            < register_handler.find("unlockWithVerifiedGrant(trackObj, verified)"),
        )
    )
    results.append(
        check(
            "refresh unlock path requires pending lead flag",
            "consumePendingRegistrationLead" in TRAINING_JS
            and "setPendingRegistrationLead" in TRAINING_JS
            and "wasLeadSentForGrant" in TRAINING_JS,
        )
    )
    results.append(
        check(
            "WhatsApp Contact path unchanged in main.js",
            'track("Contact"' in MAIN_JS
            and "window.RWPST_TRACK" in MAIN_JS,
        )
    )

    good_reg = {
        "ok": True,
        "grantToken": "t",
        "grantId": "g-new",
        "registrationSaved": True,
        "saveStatus": "complete",
        "status": "active",
        "reused": False,
        "track": "track-a",
    }
    good_ver = {"ok": True, "allowed": True, "grantId": "g-new", "track": "track-a"}
    sent: set[str] = set()

    results.append(
        check(
            "Lead allowed after persist + verify (new grant)",
            should_report_lead(good_reg, good_ver, sent),
        )
    )
    sent.add("g-new")
    results.append(
        check(
            "Lead blocked on repeat grantId",
            not should_report_lead(good_reg, good_ver, sent),
        )
    )
    reused = dict(good_reg, grantId="g-reuse", reused=True)
    results.append(
        check(
            "Lead blocked when register reused=true",
            not should_report_lead(reused, dict(good_ver, grantId="g-reuse"), set()),
        )
    )
    results.append(
        check(
            "Lead blocked when registration not persisted",
            not should_report_lead(
                {"ok": True, "grantToken": "t", "grantId": "g1"},
                good_ver,
                set(),
            ),
        )
    )
    results.append(
        check(
            "Lead blocked when verify fails",
            not should_report_lead(good_reg, {"ok": False, "allowed": False}, set()),
        )
    )
    results.append(
        check(
            "Lead blocked on page-open style missing reg",
            not should_report_lead(None, good_ver, set()),
        )
    )
    results.append(
        check(
            "unlockWithVerifiedGrant still present (videos/refresh unchanged)",
            "function unlockWithVerifiedGrant" in TRAINING_JS
            and "function verifyGrant" in TRAINING_JS
            and "applyAccessState(false)" in TRAINING_JS,
        )
    )

    passed = sum(1 for r in results if r["pass"])
    failed = len(results) - passed
    print("=" * 72)
    print("Meta Pixel + training Lead gate tests")
    print("=" * 72)
    for r in results:
        mark = "PASS" if r["pass"] else "FAIL"
        print(f"[{mark}] {r['name']}")
        if not r["pass"] and r.get("detail") is not None:
            print(f"       detail={r['detail']!r}")
    print("-" * 72)
    print(f"{passed}/{len(results)} passed, {failed} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
