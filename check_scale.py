"""Independently validate every full-scale fact's grain, sequence and referents."""
from pathlib import Path
import csv
import sys

root=Path(sys.argv[1] if len(sys.argv)>1 else 'generated/full')
def rows(name):
    with (root/name).open(encoding='utf-8',newline='') as stream:
        yield from csv.DictReader(stream)

stores={int(r['id']) for r in rows('stores.csv')}
products={int(r['id']) for r in rows('products.csv')}
assert len(stores)==60 and stores==set(range(1,61)), 'Store dimension is incomplete'
assert len(products)==600 and products==set(range(1,601)), 'Product dimension is incomplete'

def verify(name, columns, expected, check):
    with (root/name).open(encoding='utf-8',newline='') as stream:
        reader=csv.reader(stream)
        if tuple(next(reader))!=columns:
            raise ValueError(f'{name}: unexpected schema')
        count=0
        for wanted in expected:
            raw=next(reader,None)
            if raw is None:
                raise ValueError(f'{name}: missing {wanted}')
            row=tuple(map(int,raw))
            if row[:3]!=wanted or not check(row):
                raise ValueError(f'{name}: invalid facts or keys at {wanted}: {row}')
            count+=1
        if next(reader,None) is not None:
            raise ValueError(f'{name}: unexpected trailing records')
    return count

expected_stock=((d,s,k) for d in range(1,169) for s in sorted(stores) for k in sorted(products))
expected_lane=((d,s,t) for d in range(1,169) for s in sorted(stores) for t in sorted(stores) if s!=t)
stock=verify('snapshots.csv',('day','store','sku','demand','on_hand'),expected_stock,
             lambda r: len(r)==5 and 1<=r[3]<=13 and r[4]>=0)
lanes=verify('lanes.csv',('day','source','destination','transit_days','unit_cost_cents','lane_open'),expected_lane,
             lambda r: len(r)==6 and r[3]>=1 and r[4]>0 and r[5] in (0,1))
assert stock+lanes>=6_000_000, 'Fewer than six million fact rows'
print(f'{stock:,} distinct store–SKU–day positions + {lanes:,} distinct directed lane-days = {stock+lanes:,} linked facts')
