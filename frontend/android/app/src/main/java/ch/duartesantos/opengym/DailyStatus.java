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

    static String progress(String day, String today, int proteinTenths, int proteinGoalTenths,
                           int water, int waterGoal) {
        if (!today.equals(day)) {
            proteinTenths = 0;
            water = 0;
        }
        return "Protein " + grams(proteinTenths) + "/" + grams(proteinGoalTenths)
                + " g  ·  Water " + water + (waterGoal > 0 ? "/" + waterGoal : "") + " ml";
    }

    private static String grams(int tenths) {
        return tenths % 10 == 0 ? Integer.toString(tenths / 10)
                : String.format(Locale.getDefault(), "%.1f", tenths / 10.0);
    }
}
