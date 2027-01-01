"""Offline synthetic handoff checks, no private index or production build."""
from pathlib import Path
import os,sys,subprocess,shutil
root=Path(__file__).resolve().parent
t=root/"toolkit";r=root/"runtime";node=shutil.which("node")
if not node:raise SystemExit("Node.js 24+ expected")
env=dict(os.environ,PYTHONDONTWRITEBYTECODE="1",PYTHONUTF8="1")
commands=[
 (t,[sys.executable,"-m","unittest","-v","test_autocut","test_v04","test_gap_review","test_exchange","test_review_binding","test_portable_cli","test_png_jobs","test_night_tools","test_priority_review"]),
 (t,[sys.executable,"test_frameqa_core_synthetic.py"]),
 (t,[sys.executable,"test_frameqa_v13_seam_synthetic.py"]),
 (t,[node,"test-source-planner.cjs"]),
 (t,[node,"test_source_views.cjs"]),
 (t,[node,"test_digest_utf8.cjs"]),
 (t,[node,"--test","test-coverage.cjs","test-coverage-cli.cjs"]),
 (t,[node,"--test","test-identity-core.cjs","test-identity-cli.cjs","test-coverage-terminology-view.cjs"]),
 (r,[node,"test_runtime.cjs"]),
]
for wd,cmd in commands:
 print("CHECK",*cmd,flush=True)
 subprocess.run(cmd,cwd=wd,env=env,check=True)
print("All isolated synthetic research gates PASS; no production writes.")
