"""
collect_evidence.py - gather real-world sources for the Smart Filter Monitor
using WebRouter (keyless search + extract), and save them to a cached file.

Setup (Python 3.11-3.13):
    pip install webrouter
Run:
    python collect_evidence.py

Output: evidence_raw.json
  Your team then reads each source and fills in "claim", "confidence" and
  "note" by hand, and copies the good rows into evidence.json for the app.
  The app reads evidence.json (a saved copy), so it still works offline.

This is for REAL evidence only. The filter readings in the app stay
fictional sample data (filter_readings_sample.json).
"""

import json
import os
from datetime import datetime
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

from web_router import WebRouter

OUT_FILE = "evidence_raw.json"

# One search per question your research needs to answer.
QUERIES = [
    "Ontario private well water testing rates",
    "Auditor General Ontario small drinking water systems private wells 2025",
    "Public Health Ontario private well water testing",
    "private well home water treatment filter maintenance Ontario",
    "SDG target 6.1 safe drinking water indicator 6.1.1",
]

# Only keep sources from trusted domains (government, public health, UN, research).
ALLOWED_DOMAINS = (
    "ontario.ca",
    "auditor.on.ca",
    "publichealthontario.ca",
    "canada.ca",
    "statcan.gc.ca",
    "ncceh.ca",
    "un.org",
    "who.int",
    "unicef.org",
    "ac.uk",
    "mcmaster.ca",
    "queensu.ca",
    "uwaterloo.ca",
    "nih.gov",
)


def allowed(url: str) -> bool:
    host = urlparse(url).hostname or ""
    return any(host == d or host.endswith("." + d) for d in ALLOWED_DOMAINS)


def load_cache() -> dict:
    if os.path.exists(OUT_FILE):
        with open(OUT_FILE, encoding="utf-8") as f:
            return json.load(f)
    return {"rows": []}


def main() -> None:
    cache = load_cache()
    done_queries = {row["query"] for row in cache["rows"]}
    now = datetime.now(ZoneInfo("America/Toronto")).isoformat(timespec="seconds")

    with WebRouter() as router:
        for query in QUERIES:
            if query in done_queries:
                print(f"cached, skipping: {query}")
                continue
            try:
                results = router.search(query, max_results=8, timeout=10)
                urls = [u for u in results.urls if allowed(u)][:3]
                if not urls:
                    print(f"no trusted sources for: {query}")
                    continue
                pages = router.extract(urls, timeout=30)
            except Exception as err:  # provider down, timeout, bad network
                print(f"failed ({err}): {query} - keeping existing cache")
                continue

            for page in pages.documents:
                cache["rows"].append({
                    "query": query,
                    "source_url": page.url,
                    "retrieved_at": now,
                    "provider": results.provider,
                    "excerpt": (page.markdown or "")[:1500],
                    # Fill these in by hand after reading the source:
                    "claim": None,
                    "confidence": None,   # high / medium / low
                    "note": None,         # date it covers, place, limits
                    "evidence_or_assumption": None,
                })
            print(f"saved {len(pages.documents)} sources for: {query}")

            # Save after every query so a crash doesn't lose work.
            with open(OUT_FILE, "w", encoding="utf-8") as f:
                json.dump(cache, f, indent=2, ensure_ascii=False)

    print(f"done - {len(cache['rows'])} rows in {OUT_FILE}")


if __name__ == "__main__":
    main()
