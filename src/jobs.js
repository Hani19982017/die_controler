// Very simple per-shop "background job" runner.
// Replace the interval body with your real code.

const timers = new Map();

export function createJobs() {
  function start(shop) {
    if (timers.has(shop)) return;

    const t = setInterval(() => {
      console.log(`[JOB] shop=${shop} running... ${new Date().toISOString()}`);
      // Put your real repeating work here
    }, 5000);

    timers.set(shop, t);
    console.log(`[JOB] shop=${shop} started`);
  }

  function stop(shop) {
    const t = timers.get(shop);
    if (!t) return;
    clearInterval(t);
    timers.delete(shop);
    console.log(`[JOB] shop=${shop} stopped`);
  }

  function stopAll() {
    for (const shop of timers.keys()) stop(shop);
  }

  return { start, stop, stopAll };
}
