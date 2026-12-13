"""Maak een zelfstandige BAL/BKL-kopie van de officiële NvT-cache voor GUI2."""

from __future__ import annotations

import argparse
import json
from pathlib import Path


REGULATIONS = ("BAL", "BKL")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path, help="Officiële artikel-NvT-cache als JSON")
    parser.add_argument("target", type=Path, help="Uitvoerbestand voor de zelfstandige GUI2-cache")
    args = parser.parse_args()

    source = json.loads(args.source.read_text(encoding="utf-8"))
    regulations = source.get("regulations", {})
    selected = {regulation: regulations[regulation] for regulation in REGULATIONS}
    result = {"schema": 1, "scope": "GUI2 zelfstandige NvT-cache", "regulations": selected}
    args.target.parent.mkdir(parents=True, exist_ok=True)
    args.target.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    for regulation, entries in selected.items():
        article_count = len(entries)
        note_count = sum(len(entry.get("notes", [])) for entry in entries.values())
        print(f"{regulation}: {article_count} artikelen, {note_count} officiële NvT-passages")


if __name__ == "__main__":
    main()
