# Retail Transfer Map

[Download the full source and test suite](retail-transfer-map-source.zip). The archive preserves the folder layout used by the commands below; extract it before running them. The browser demo runs directly from this repository.

### A policy comparison for moving surplus stock without undercutting donor coverage

A regional retail team has shelf gaps, surplus stock and a fixed freight budget. Which dispatch rule should it use: **send the soonest-arriving case packs** or **prioritize contribution per unit after freight**? This independent portfolio simulation uses fictional stores, synthetic SKU positions and modeled rates. It is not an account of employer systems or real transactions.

[Open the interactive map](https://rpate2000.github.io/retail-transfer-map/) · [Analytics engine](model.mjs) · [Independent SQLite audit](audit.sql)

![Synthetic default scenario: purple dispatch routes cross four store districts, next to a comparison of earliest-arrival and highest-contribution policies.](dispatch-map.png)

## The decision

At snapshot day 168 with a $250 freight budget, donor floor of three days, recipient target of four days and a three-day transit cap:

| Dispatch priority | Units moved | Freight | Modeled contribution after freight | Evidence lines |
|---|---:|---:|---:|---:|
| Earliest arrival | **530** | $248.74 | $4,975.66 | 42 |
| Highest unit contribution | 440 | $248.40 | **$7,928.92** | 40 |

Here the contribution-first rule gives up 90 moved units to increase modeled contribution by $2,953.26. Choose earliest arrival when getting more stock toward a target is the priority in this scenario; choose contribution-first when the simulated margin trade-off is acceptable. Neither policy guarantees fulfilled demand or an optimal routing plan.

## Explore, compare and audit

- Eight independent controls: day, destination district, SKU family, donor cover floor, recipient cover target, transit cap, freight budget and dispatch priority.
- The map depicts the 12 largest store-pair routes; the policy receipt and *What changed?* summary update immediately. Both policies always use the same settings except for priority. The first 24 evidence rows appear below the map; the CSV contains all lines and current settings.
- Donor stock can only come from units above `max(floor, target) × daily demand`. A recipient can only receive up to its target stock gap. Neither limit can be reused after a transfer. An allocation must be a whole case pack; a lane must be open, inside the transit cap and contribute positively after freight. Spend is tracked in integer cents.
- Earliest-arrival priority breaks ties on route unit cost. Contribution priority breaks ties on transit time. Both then break ties by SKU and stable source/destination IDs. Those orderings are deliberately **greedy rules**, not an optimization solver.
- Assumptions: single point-in-time dispatch decision, no multi-hop transfers, route consolidation, unloading capacity, fill probability, shipment arrivals updating stock, limited shelf life, or timing-specific cost of stockouts. The modeled margin credit assumes moved stock has value at the recipient; it is not realized incremental margin. The map is schematic and represents fictional stores, not geographic coordinates.

## Data and technical evidence

`201,600` store–SKU–day positions (168 × 20 × 60) + `63,840` directed lane–day facts (168 × 20 × 19) = **265,440 synthetic fact rows**. The generator is seeded and reproducible. The browser computes one selected day locally from the same generator; no oversized extracts or external dependencies are required.

| Skill demonstrated | Working evidence |
|---|---|
| Inventory analysis, stock-cover assumptions, allocation design | [Model and constraint ordering](model.mjs), [decision baselines](model.test.mjs) |
| Operations data modeling and reproducibility | [Day/store/SKU and day/source/destination generator](generate.mjs) |
| SQL validation and controls | [SQL lineage rejoin and aggregate guards](audit.sql), [stdlib SQLite runner](audit.py) |
| Dashboard and data storytelling | [Semantic page](index.html), [decision controls, map and export](app.mjs), [design and responsive layout](style.css) |
| Excel-friendly evidence | UTF‑8 CSV with full rows, scenario metadata, minor-unit cents and independent comparison total |

## Run locally

```sh
python3 -m http.server 8000 --directory docs
# Open http://localhost:8000
node --test
node tools/generate.mjs generated
python3 tools/audit.py generated day168-earliest.csv
python3 tools/audit.py generated day168-contribution.csv
```

Browser modules require HTTP rather than opening the HTML file directly. Node 20+ and Python 3.10+ suffice; no third-party runtime packages. Import the downloaded CSV into Excel with **Data → From Text/CSV** to preserve identifiers and choose column types. The SQL audit checks exported evidence against the source; it does not claim the chosen rows are globally optimal.

**Design fingerprint:** parchment surface `#F7F3DF`, plum ink `#32213D`, mustard `#E6B941`, and a moss comparison accent `#365644`. A woven-grid store atlas pairs with a freight receipt; Georgia section heads, monospaced routing labels and semantic HTML controls separate the visual layers. Direction, labels and line weight carry meaning without relying on hue alone.
