"""
Rebuild the swayamsevak feed's small list (rssgpt.sangh_brief) from the Sangh
stories. The dedupe and the anonymising rewrite do this themselves; run it by
hand after editing stories directly (pinning one, hiding one).

    python -m backend.scripts.build_sangh_brief
"""
import sys

from backend.services import sangh_brief

if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    print("feed list rebuilt:", sangh_brief.rebuild(), "stories")
