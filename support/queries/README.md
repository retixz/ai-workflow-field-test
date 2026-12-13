# Diagnostic queries

Read-only queries for diagnosis. They select ids, statuses and times, never names, addresses, phone numbers or emails. A person runs them against a cloud database, for example `psql "<connection string>" -f support/queries/health.sql`. Agents run them only against the local PGlite.

| Query | What it answers | Environments |
|---|---|---|
| [`health.sql`](health.sql) | How many couriers are active, and how many orders are in each status | all |
| [`stuck-orders.sql`](stuck-orders.sql) | Which orders have stayed `placed` for more than 2 minutes | all |
