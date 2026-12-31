package ch.duartesantos.opengym;

import java.util.Calendar;
import java.util.Locale;

/** Date-scoped rules shared by the notification actions and the app. */
final class DailyStatus {
    static boolean due(String name, String takenDay, String today) {
        return !name.isEmpty() && !today.equals(takenDay);
    }

    static boolean current(String expected, String actual, String actionDay, String today) {
        return !expected.isEmpty() && expected.equals(actual) && today.equals(actionDay);
    }

    static long nextDay(long now) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(now);
        c.add(Calendar.DATE, 1);
        c.set(Calendar.HOUR_OF_DAY, 0);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        return c.getTimeInMillis();
    }

    // Anchor reminders to local wall time so logging a drink never restarts a two-hour timer.
    static long nextReminder(long now) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(now);
        int hour = c.get(Calendar.HOUR_OF_DAY);
        if (hour >= 20) c.add(Calendar.DATE, 1);
        c.set(Calendar.HOUR_OF_DAY, hour < 8 || hour >= 20 ? 8 : (hour / 2 + 1) * 2);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        return c.getTimeInMillis();
    }

    static boolean inWindow(long scheduled, long now) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(now);
        int hour = c.get(Calendar.HOUR_OF_DAY);
        return hour >= 8 && hour <= 20 && scheduled > 0 && now >= scheduled && now - scheduled < 3600000L;
    }

    static int waterTotal(boolean sameDay, int logged, int imported, int glasses) {
        long total = (sameDay ? logged : 0) + 250L * Math.max(0, glasses - (sameDay ? imported : 0));
        return (int)Math.min(Integer.MAX_VALUE, total);
    }

    static boolean acceptGlass(String profile, String current, String day, String today,
                               int count, int expected, boolean enabled, Intake water) {
        return enabled && !profile.isEmpty() && profile.equals(current) && today.equals(day)
                && count == expected && count < 10000 && water.pending();
    }

    static final class Intake {
        final int amount, goal;
        final boolean water;

        Intake(boolean water, boolean sameDay, int amount, int goal) {
            this.water = water;
            this.amount = sameDay ? amount : 0;
            this.goal = goal;
        }

        boolean pending() { return goal > 0 && amount < goal; }

        private String format(int value) {
            return water ? Integer.toString(value) : grams(value);
        }

        String title() {
            return (water ? "Water · " : "Protein · ") + format(amount) + " / " + format(goal)
                    + (water ? " ml" : " g");
        }

        String detail() {
            return pending() ? (100L * amount / goal) + "% · " + format(goal - amount)
                    + (water ? " ml" : " g") + " left today" : "Goal reached today";
        }
    }

    private static String grams(int tenths) {
        return tenths % 10 == 0 ? Integer.toString(tenths / 10)
                : String.format(Locale.getDefault(), "%.1f", tenths / 10.0);
    }
}
