-- Orders still placed after 2 minutes. Read-only, no personal data.
SELECT id, restaurant_id, created_at, now() - created_at AS waiting
FROM orders
WHERE status = 'placed' AND created_at < now() - interval '2 minutes'
ORDER BY created_at;
