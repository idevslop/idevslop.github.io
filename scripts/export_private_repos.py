#!/usr/bin/env python3
"""Refresh the public manifest of allowlisted private repositories.

The GitHub token is only read from PRIVATE_REPOS_TOKEN. It is never written to
the manifest or exposed to the browser. Only metadata for repositories listed
in private-repos.txt is published.
"""

from __future__ import annotations

import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ALLOWLIST = ROOT / "private-repos.txt"
OUTPUT = ROOT / "data" / "private-repos.json"
API = "https://api.github.com"
USER_AGENT = "idevslop-archive"
DEFAULT_REPOSITORY = "idevslop/idevslop.github.io"


def read_allowlist() -> list[tuple[str, str | None, str | None]]:
    entries: list[tuple[str, str | None, str | None]] = []
    seen: set[str] = set()

    for raw_line in ALLOWLIST.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue

        parts = [part.strip() for part in line.split("|")]
        repo_name = parts[0]
        display_name = parts[1] if len(parts) > 1 and parts[1] else None
        badge = parts[2] if len(parts) > 2 and parts[2] else None

        if repo_name and repo_name not in seen:
            entries.append((repo_name, display_name, badge))
            seen.add(repo_name)

    return entries


def github_request(path: str, token: str) -> dict:
    request = urllib.request.Request(
        f"{API}{path}",
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "User-Agent": USER_AGENT,
            "X-GitHub-Api-Version": "2022-11-28",
        },
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


def slugify(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


def build_entry(
    owner: str,
    repo_name: str,
    display_name: str | None,
    badge: str | None,
    data: dict,
) -> dict:
    description = (data.get("description") or "").strip() or "Private build."
    if description == "Private build.":
        long_description = description
    else:
        long_description = f"{description.rstrip('.')}. Private build; source not public yet."

    return {
        "repo": repo_name,
        "name": display_name or repo_name.replace("-", " ").replace("_", " ").title(),
        "slug": slugify(repo_name),
        "description": description,
        "longDescription": long_description,
        "language": data.get("language") or "Other",
        "stars": None,
        "forks": None,
        "pushedAt": None,
        "topics": (data.get("topics") or [])[:6],
        "url": f"https://github.com/{owner}",
        "linkLabel": "OPEN GITHUB PROFILE ↗",
        "badge": "PRIVATE BUILD",
        "logoKind": "sigil",
        "logoBadge": badge or None,
        "private": True,
    }


def main() -> int:
    token = os.environ.get("PRIVATE_REPOS_TOKEN", "").strip()
    if not token:
        print("PRIVATE_REPOS_TOKEN is not set; keeping the existing manifest.")
        return 0

    owner = os.environ.get("GITHUB_REPOSITORY", DEFAULT_REPOSITORY).split("/")[0]
    entries = read_allowlist()
    private_repos: list[dict] = []

    for repo_name, display_name, badge in entries:
        try:
            data = github_request(f"/repos/{owner}/{repo_name}", token)
        except urllib.error.HTTPError as error:
            if error.code == 404:
                print(f"skip {repo_name}: not found or not accessible")
                continue
            raise

        if not data.get("private"):
            print(f"skip {repo_name}: now public")
            continue

        private_repos.append(build_entry(owner, repo_name, display_name, badge, data))
        print(f"include {repo_name}")

    private_repos.sort(key=lambda item: item["name"].lower())

    existing = {}
    if OUTPUT.exists():
        try:
            existing = json.loads(OUTPUT.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            existing = {}

    if existing.get("repos") == private_repos:
        print("Private manifest already current.")
        return 0

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(
        json.dumps(
            {
                "generatedAt": datetime.now(timezone.utc)
                .replace(microsecond=0)
                .isoformat()
                .replace("+00:00", "Z"),
                "repos": private_repos,
            },
            indent=2,
            ensure_ascii=False,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"Wrote {len(private_repos)} private repositories to {OUTPUT.relative_to(ROOT)}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
