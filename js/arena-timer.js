(() => {
  'use strict';

  /** Časomíra založená na performance.now(); interval slouží pouze k překreslení. */
  class ArenaTimer {
    constructor({ onTick, onExpire, refreshMs = 50 } = {}) {
      this.onTick = typeof onTick === 'function' ? onTick : () => {};
      this.onExpire = typeof onExpire === 'function' ? onExpire : () => {};
      this.refreshMs = refreshMs;
      this.durationMs = 0;
      this.remainingMs = 0;
      this.endAt = 0;
      this.intervalId = null;
      this.running = false;
      this.paused = false;
      this.expired = false;
    }

    start(durationMs) {
      this.stop();
      this.durationMs = Math.max(0, Number(durationMs) || 0);
      this.remainingMs = this.durationMs;
      this.endAt = performance.now() + this.durationMs;
      this.running = true;
      this.paused = false;
      this.expired = false;
      this.tick();
      if (this.running) this.intervalId = setInterval(() => this.tick(), this.refreshMs);
    }

    tick() {
      if (!this.running) return;
      this.remainingMs = Math.max(0, this.endAt - performance.now());
      this.onTick(this.remainingMs, this.durationMs);
      if (this.remainingMs <= 0 && !this.expired) {
        this.expired = true;
        this.clearInterval();
        this.running = false;
        this.onExpire();
      }
    }

    pause() {
      if (!this.running) return false;
      this.remainingMs = Math.max(0, this.endAt - performance.now());
      this.clearInterval();
      this.running = false;
      this.paused = true;
      this.onTick(this.remainingMs, this.durationMs);
      return true;
    }

    resume() {
      if (!this.paused || this.remainingMs <= 0) return false;
      this.endAt = performance.now() + this.remainingMs;
      this.running = true;
      this.paused = false;
      this.intervalId = setInterval(() => this.tick(), this.refreshMs);
      this.tick();
      return true;
    }

    stop() {
      this.clearInterval();
      this.running = false;
      this.paused = false;
      this.expired = false;
    }

    clearInterval() {
      if (this.intervalId !== null) clearInterval(this.intervalId);
      this.intervalId = null;
    }

    getRemaining() {
      if (this.running) return Math.max(0, this.endAt - performance.now());
      return Math.max(0, this.remainingMs);
    }
  }

  window.ArenaTimer = ArenaTimer;
})();
