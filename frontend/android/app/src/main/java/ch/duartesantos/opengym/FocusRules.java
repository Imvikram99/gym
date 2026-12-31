package ch.duartesantos.opengym;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/** Rules for the user's selected social apps. No launcher, phone, settings or system apps. */
final class FocusRules {
    static final long LIMIT = 10 * 60_000L;
    static final int STEPS = 1000;
    static final Map<String,String> APPS;
    static {
        Map<String,String> apps = new LinkedHashMap<>();
        apps.put("com.instagram.android", "Instagram");
        apps.put("com.instagram.lite", "Instagram Lite");
        apps.put("com.google.android.youtube", "YouTube");
        apps.put("com.facebook.katana", "Facebook");
        apps.put("com.facebook.lite", "Facebook Lite");
        apps.put("com.twitter.android", "X");
        apps.put("com.snapchat.android", "Snapchat");
        apps.put("com.reddit.frontpage", "Reddit");
        apps.put("com.instagram.barcelona", "Threads");
        apps.put("com.pinterest", "Pinterest");
        apps.put("com.zhiliaoapp.musically", "TikTok");
        apps.put("com.linkedin.android", "LinkedIn");
        APPS = Collections.unmodifiableMap(apps);
    }

    // Switching directly between selected apps keeps a single continuous session.
    static final class Session {
        private long since = -1;
        void foreground(boolean selected, long now) {
            if (!selected) since = -1;
            else if (since < 0) since = now;
        }
        long remaining(long now) {
            return since < 0 ? LIMIT : Math.max(0, LIMIT - (now - since));
        }
    }

    static long dailyUsed(long saved, long elapsed, long sinceMidnight) {
        return Math.min(LIMIT, saved + Math.max(0L, Math.min(elapsed, sinceMidnight)));
    }

    static int afterSteps(int remaining, long delta, long previousNanos, long eventNanos, long lockedAt) {
        if (remaining <= 0 || delta <= 0 || eventNanos <= lockedAt) return remaining;
        // A cumulative batch crossing the cutoff only proves its last step came after it.
        long credit = previousNanos < lockedAt && lockedAt > 0 ? 1 : delta;
        return (int)Math.max(0L, remaining - credit);
    }

    private FocusRules() {}
}
