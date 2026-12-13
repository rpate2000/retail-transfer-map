"""Load CSVs with declared affinity and audit the browser export independently."""
import csv
from pathlib import Path
import sqlite3
import sys
root = Path(sys.argv[1] if len(sys.argv)>1 else "generated")
db = sqlite3.connect(":memory:")
dims = {
    "stores": ("stores.csv", {"name","district"}),
    "products": ("products.csv", {"category"}),
    "snapshots": ("snapshots.csv", set()),
    "lanes": ("lanes.csv", set()),
    "evidence": (sys.argv[2] if len(sys.argv)>2 else "day168-earliest.csv", {"source","destination","district","policy","scopeDistrict","scopeCategory"}),
}
for table,(name,strings) in dims.items():
    with (root/name).open(encoding="utf-8-sig",newline="") as handle:
        rows=csv.reader(handle)
        columns=next(rows)
        if not all(c.isidentifier() and c.isascii() for c in columns):
            raise ValueError("Invalid CSV column name")
        db.execute(f"CREATE TABLE {table} ("+",".join(c+(" TEXT" if c in strings else " INTEGER") for c in columns)+")")
        db.executemany(f"INSERT INTO {table} VALUES ("+",".join("?" for _ in columns)+")",rows)
db.executescript("CREATE UNIQUE INDEX sx ON snapshots(day,store,sku);CREATE UNIQUE INDEX lx ON lanes(day,source,destination);")
violations=db.execute((Path(__file__).resolve().parents[1]/"sql/audit.sql").read_text()).fetchall()
print("Evidence rows, units, freight cents, contribution cents:",
      db.execute("SELECT count(*),coalesce(sum(qty),0),coalesce(sum(cost),0),coalesce(sum(net),0) FROM evidence").fetchone())
if violations:
    for line in violations[:10]:
        print("Violation:", line)
    raise SystemExit(1)
print("PASS: lane, whole-pack, coverage, cost, scope and budget checks")
