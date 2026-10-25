"""
Turn backend/.env into the Lambda's environment, with production settings.

  python deploy/lambda_env.py backend/.env --origin https://rssgpt.in > deploy/lambda-env.local.json
  aws lambda update-function-configuration --function-name rssgpt-api \
      --environment file://deploy/lambda-env.local.json

The output holds secrets: *.local.json is git-ignored, delete it afterwards.
Lambda allows 4 KB of environment in total; this script says how much is used.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

# Production values that always win over the file.
FORCED = {
    "APP_ENV": "production",            # hides source videos and /docs
    "AUTH_DEBUG_RETURN_OTP": "false",   # never return the OTP in a response
    "WEB_RESEARCH_DEBUG_DIR": "",       # no per-post traces (read-only disk)
    "LOG_JSON": "true",
    "LAMBDA_ARTIFACTS_DIR": "/tmp/artifacts",
    "TRANSCRIPT_CACHE_DIR": "/tmp/transcripts",
}
# Not used by the API, or set by Lambda itself.
DROP = {
    "SMTP_PORT_DEBUG", "AWS_REGION", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY",
    "SEARXNG_URL",  # localhost on a laptop; DuckDuckGo is used unless a real instance is set
}
REQUIRED = ("MONGODB_URI", "MONGODB_DATABASE", "NEWS_MONGODB_DATABASE", "JWT_SECRET", "DEEPSEEK_API_KEY", "GEMINI_API_KEY", "PINECONE_API_KEY")


def parse(path: Path) -> dict[str, str]:
    out: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        m = re.match(r"^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$", line)
        if not m:
            continue
        key, value = m.group(1), m.group(2).strip()
        if not value.startswith(("'", '"')):
            # An inline comment, including a value that is only a comment
            # ("KEY=  # TODO"), is not part of the value.
            value = "" if value.startswith("#") else re.sub(r"\s+#.*$", "", value)
        out[key] = value.strip().strip('"').strip("'")
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("env_file", type=Path)
    ap.add_argument("--origin", action="append", required=True, help="Site origin(s) for CORS, e.g. https://rssgpt.in")
    ap.add_argument("--allow-missing", action="store_true", help="Write it even if a required key is blank (e.g. AI keys to come).")
    args = ap.parse_args()

    env = {k: v for k, v in parse(args.env_file).items() if v != "" and k not in DROP}
    env.update({k: v for k, v in FORCED.items()})
    env = {k: v for k, v in env.items() if v != "" or k in FORCED}
    origins = set(args.origin)
    for o in list(origins):
        if "://www." not in o:
            origins.add(o.replace("://", "://www."))
    env["CORS_ORIGINS"] = ",".join(sorted(origins))

    missing = [k for k in REQUIRED if not env.get(k)]
    payload = json.dumps({"Variables": env}, ensure_ascii=False)
    size = sum(len(k) + len(v) for k, v in env.items())
    print(payload)
    print(f"{len(env)} variables, {size} bytes of the 4096 Lambda allows.", file=sys.stderr)
    if missing:
        print(f"MISSING: {', '.join(missing)}", file=sys.stderr)
    if size > 4096:
        print("Too large for Lambda: remove unused variables from the file.", file=sys.stderr)
        return 1
    return 1 if missing and not args.allow_missing else 0


if __name__ == "__main__":
    raise SystemExit(main())
