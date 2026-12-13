-- A row in either result set is a breach. Deliberately rejoin exports to source facts.
WITH budget AS (
  SELECT 'freight_budget' AS issue,CAST(sum(e.cost) AS TEXT) AS detail
  FROM evidence e HAVING sum(e.cost)>min(e.budget)*100
), line_checks AS (
  SELECT 'line_validation' AS issue,e.sourceId||'>'||e.destinationId||'/'||e.sku AS detail
  FROM evidence e LEFT JOIN products p ON p.id=e.sku
  LEFT JOIN lanes l ON l.day=e.day AND l.source=e.sourceId AND l.destination=e.destinationId
  LEFT JOIN snapshots da ON da.day=e.day AND da.store=e.sourceId AND da.sku=e.sku
  LEFT JOIN snapshots db ON db.day=e.day AND db.store=e.destinationId AND db.sku=e.sku
  LEFT JOIN stores t ON t.id=e.destinationId
  WHERE da.store IS NULL OR db.store IS NULL OR l.source IS NULL OR p.id IS NULL OR t.id IS NULL
     OR e.sourceId=e.destinationId OR e.qty<=0 OR e.qty%p.pack!=0 OR e.pack!=p.pack
     OR e.cost!=l.unit_cost_cents*e.qty OR e.rate!=l.unit_cost_cents OR e.days!=l.transit_days
     OR l.lane_open!=1 OR e.days>e.eta OR l.unit_cost_cents>=p.unit_margin_cents OR e.margin!=p.unit_margin_cents
     OR e.net!=(p.unit_margin_cents-l.unit_cost_cents)*e.qty
     OR e.sourceSnapshot!=da.on_hand OR e.sourceDemand!=da.demand
     OR e.destinationSnapshot!=db.on_hand OR e.destinationDemand!=db.demand
     OR (e.scopeDistrict!='All' AND e.scopeDistrict!=t.district)
     OR (e.scopeCategory!='All' AND e.scopeCategory!=p.category)
), donor AS (
  SELECT 'donor_cover' issue,e.sourceId||'/'||e.sku detail
  FROM evidence e JOIN snapshots s ON s.day=e.day AND s.store=e.sourceId AND s.sku=e.sku
  GROUP BY e.day,e.sourceId,e.sku HAVING sum(e.qty)>max(0,max(s.on_hand-s.demand*max(e.floor,e.target)))
), recipient AS (
  SELECT 'recipient_cover' issue,e.destinationId||'/'||e.sku detail
  FROM evidence e JOIN snapshots s ON s.day=e.day AND s.store=e.destinationId AND s.sku=e.sku
  GROUP BY e.day,e.destinationId,e.sku HAVING sum(e.qty)>max(0,max(s.demand*e.target-s.on_hand))
)
SELECT * FROM budget UNION ALL SELECT * FROM line_checks UNION ALL SELECT * FROM donor UNION ALL SELECT * FROM recipient;
