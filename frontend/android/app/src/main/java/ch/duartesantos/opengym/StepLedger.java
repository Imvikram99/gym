package ch.duartesantos.opengym;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/** Local calendar totals, independent of the device's cumulative counter. */
final class StepLedger {
    final Map<String, Long> days = new HashMap<>();
    long last = -1, timestamp = -1;
    int boot = -1;

    static String day(long millis) {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(millis);
    }

    static String[] week(long now) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(now);
        String[] result = new String[7];
        for (int i = 6; i >= 0; i--) {
            result[i] = day(c.getTimeInMillis());
            c.add(Calendar.DATE, -1);
        }
        return result;
    }

    void pause() {
        last = -1;
        timestamp = -1;
    }

    // Counter events contain steps since boot. A detector event is one step.
    // A new tracking session must never import the phone's earlier walking.
    long accept(int bootId, long nanos, long raw, boolean detector, String date) {
        if (raw < 0 || nanos < 0) return 0;
        if (bootId != boot) {
            pause();
            boot = bootId;
        }
        if (nanos <= timestamp) return 0;
        timestamp = nanos;
        long delta = detector ? 1 : last < 0 || raw < last ? 0 : raw - last;
        last = detector ? -1 : raw;
        days.put(date, days.getOrDefault(date, 0L) + delta);
        return delta;
    }
}
