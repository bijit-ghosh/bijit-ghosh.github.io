"""Run with python3 restart.py. Uses only the standard library."""
import os
import sqlite3
import subprocess
import sys
import tempfile
from pathlib import Path


def connect(name):
    db = sqlite3.connect(name)
    db.execute("CREATE TABLE IF NOT EXISTS batches (batch TEXT, body TEXT)")
    return db


def worker(point, recovery):
    local = connect("sender.db")
    remote = connect("receiver.db")
    if local.execute("SELECT 1 FROM batches WHERE batch='B17'").fetchone():
        return
    if point == "before":
        os._exit(17)
    with remote:
        if recovery == "key":
            remote.execute("CREATE UNIQUE INDEX IF NOT EXISTS once_only ON batches(batch)")
            remote.execute("INSERT OR IGNORE INTO batches VALUES ('B17','125.00')")
            row = remote.execute("SELECT body FROM batches WHERE batch='B17'").fetchone()
            if row != ("125.00",):
                raise ValueError("Changed payload for B17")
        else:
            remote.execute("INSERT INTO batches VALUES ('B17','125.00')")
    if point == "between":
        os._exit(17)
    with local:
        local.execute("INSERT INTO batches VALUES ('B17','125.00')")
    if point == "after":
        os._exit(17)


def trial(point, recovery):
    with tempfile.TemporaryDirectory() as folder:
        for stop, expected in [(point, 17), ("resume", 0)]:
            cmd = [sys.executable, str(Path(__file__).resolve()), stop, recovery]
            status = subprocess.run(cmd, cwd=folder).returncode
            if status != expected:
                raise RuntimeError(status)
        db = sqlite3.connect(Path(folder) / "receiver.db")
        count = db.execute("SELECT count(*) FROM batches").fetchone()[0]
        db.close()
        return count


if __name__ == "__main__":
    if len(sys.argv) > 1:
        worker(*sys.argv[1:])
    else:
        for point in ("before", "between", "after"):
            for mode in ("plain", "key"):
                counts = [trial(point, mode) for _ in range(10)]
                print(point, mode, sum(counts), "rows for 10 batches")
