package ch.duartesantos.opengym;

/** A voluntary ten-minute timer followed by a walk. No other apps are observed. */
final class FocusRules {
    static final long LIMIT = 10 * 60_000L;
    static final int STEPS = 1000;

    static long remaining(long end, long now) {
        return Math.max(0, end - now);
    }

    static int afterSteps(int remaining, long delta, long previousNanos, long eventNanos, long lockedAt) {
        if (remaining <= 0 || delta <= 0 || eventNanos <= lockedAt) return remaining;
        // A cumulative batch crossing the cutoff only proves its last step came after it.
        long credit = previousNanos < lockedAt && lockedAt > 0 ? 1 : delta;
        return (int)Math.max(0L, remaining - credit);
    }

    private FocusRules() {}
}
