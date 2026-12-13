import { Client } from "pg";

export type Env = {
  DATABASE_URL: string;
  ADMIN_TOKEN?: string;
  CITY_NAME: string;
  COURIER_SPEED_MPS?: string;
  CITY_DO: DurableObjectNamespace<import("./dispatch").CityDispatch>;
  ORDER_EVENTS: Queue<OrderEvent>;
  READ_LIMIT: RateLimit;
  WRITE_LIMIT: RateLimit;
  ASSETS: Fetcher;
};

export type OrderEvent = { type: string; orderId: number; courierId?: number; at: string };

// one connection per request / tick; Workers can't keep a pool between requests
export async function withDb<T>(env: Env, fn: (db: Client) => Promise<T>): Promise<T> {
  const db = new Client({ connectionString: env.DATABASE_URL });
  await db.connect();
  try {
    return await fn(db);
  } finally {
    await db.end();
  }
}
