-- Active couriers, and orders by status. Read-only, no personal data.
SELECT 'active couriers' AS what, count(*) AS n FROM couriers WHERE active
UNION ALL
SELECT 'orders ' || status, count(*) FROM orders GROUP BY status
ORDER BY what;
