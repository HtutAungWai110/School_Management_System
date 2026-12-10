import IORedis from "ioredis";

export const REDIS_URL = process.env.REDIS_URL ?? "redis://127.0.0.1:6379";

/**
 * A Redis connection for BullMQ.
 *
 * Workers must run with `maxRetriesPerRequest: null` (BullMQ rejects anything
 * else); request-side producers use a short retry budget instead, so a Redis
 * outage fails an enqueue quickly rather than hanging the HTTP request.
 */
export function createRedisConnection({ forWorker = false }: { forWorker?: boolean } = {}) {
  return new IORedis(REDIS_URL, {
    maxRetriesPerRequest: forWorker ? null : 1,
    connectTimeout: 5000,
    enableOfflineQueue: forWorker,
  });
}
