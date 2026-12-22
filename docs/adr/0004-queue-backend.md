# 0004. Run BullMQ on PostgreSQL and drop Redis from the MVP

Status: Accepted, 2026-12-22. Changes the brief, approved by the owner.

## Context

The brief specifies Redis and BullMQ. BullMQ 6 can also use PostgreSQL, covering queues, rate limiting, deduplication and events. [Its documentation](https://docs.bullmq.io/guide/postgresql) calls Redis the most battle-tested option and reports roughly 1.5 to 2 times lower throughput on PostgreSQL. Structyra jobs last seconds to minutes, so queue throughput is not the bottleneck. Snapshot caching is already a PostgreSQL lookup.

## Decision

Use BullMQ with its PostgreSQL backend. Test worker crash recovery, retries and progress events before building on it. If those tests fail, use Redis.

## Spike result, 2026-12-22

BullMQ 6.9.0 on PostgreSQL 18, one run on a local container. A worker killed mid-job was detected as stalled and a second worker finished the job. Three-attempt retries, deduplication by job id, progress events across processes and repeated migrations all worked. Sustained load and database restarts were not tested.

## Consequences

One less service to run, secure and back up. The backend is less proven. Queue code stays in one module, so moving to Redis changes the backend configuration and Docker Compose. HTTP rate limits are per API instance until a shared store is needed.
