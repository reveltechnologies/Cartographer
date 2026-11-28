export interface SlidingWindowRateLimiterOptions {
  maxRequests: number;
  windowMs: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Serialized sliding-window rate limiter.
 * Guarantees no more than `maxRequests` slots are granted in any `windowMs` interval,
 * even when multiple callers invoke `acquire()` concurrently.
 */
export class SlidingWindowRateLimiter {
  readonly maxRequests: number;
  readonly windowMs: number;
  private readonly now: () => number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly timestamps: number[] = [];
  private cooldownUntil = 0;
  private queueTail: Promise<void> = Promise.resolve();

  constructor(options: SlidingWindowRateLimiterOptions) {
    if (!Number.isInteger(options.maxRequests) || options.maxRequests < 1) {
      throw new Error("maxRequests must be a positive integer.");
    }
    if (!Number.isFinite(options.windowMs) || options.windowMs <= 0) {
      throw new Error("windowMs must be a positive number.");
    }

    this.maxRequests = options.maxRequests;
    this.windowMs = options.windowMs;
    this.now = options.now ?? (() => Date.now());
    this.sleep = options.sleep ?? defaultSleep;
  }

  /** Delays subsequent acquisitions when an upstream 429 reports `Retry-After`. */
  applyCooldown(durationMs: number): void {
    if (!Number.isFinite(durationMs) || durationMs <= 0) {
      return;
    }
    const target = this.now() + durationMs;
    if (target > this.cooldownUntil) {
      this.cooldownUntil = target;
    }
  }

  async acquire(): Promise<void> {
    let releaseTurn: (() => void) | undefined;
    const prevTurn = this.queueTail;
    this.queueTail = new Promise<void>((resolve) => {
      releaseTurn = resolve;
    });

    await prevTurn;
    try {
      while (true) {
        const currentTime = this.now();
        this.prune(currentTime);

        const cooldownWait = this.cooldownUntil - currentTime;
        if (cooldownWait > 0) {
          await this.sleep(cooldownWait);
          continue;
        }

        if (this.timestamps.length < this.maxRequests) {
          this.timestamps.push(this.now());
          return;
        }

        const oldest = this.timestamps[0];
        const windowWait = oldest !== undefined ? oldest + this.windowMs - currentTime : 1;
        await this.sleep(Math.max(1, windowWait));
      }
    } finally {
      releaseTurn?.();
    }
  }

  getActiveCount(): number {
    this.prune(this.now());
    return this.timestamps.length;
  }

  private prune(currentTime: number): void {
    const cutoff = currentTime - this.windowMs;
    while (this.timestamps.length > 0) {
      const oldest = this.timestamps[0];
      if (oldest === undefined || oldest > cutoff) {
        break;
      }
      this.timestamps.shift();
    }
  }
}
