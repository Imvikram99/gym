package ch.duartesantos.opengym;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import androidx.core.app.NotificationCompat;
import com.getcapacitor.JSObject;
import java.util.UUID;

/** Local daily notifications. No server, step sensor or open WebView required. */
public final class DailyNotifications extends BroadcastReceiver {
    private static final String CHANNEL = "gym-daily-health";
    private static final String WATER = "gym-water", PROTEIN = "gym-protein";
    private static final String REMIND = "gym.daily.INTAKE";
    private static final int INTAKE = 4784, WATER_ID = 4785, PROTEIN_ID = 4786;
    private static final String TAKEN = "gym.daily.TAKEN";
    private static final int SUMMARY = 4781, MED = 4782, ROLLOVER = 4783;
    private static final int FLAGS = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("gym_daily_health", Context.MODE_PRIVATE);
    }

    private static String today() { return StepLedger.day(System.currentTimeMillis()); }

    private static String owner(Context c) { return prefs(c).getString("active", ""); }

    private static boolean allowed(Context c, String id) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (!nm.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT < 26) return true;
        NotificationChannel channel = nm.getNotificationChannel(id);
        return channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    static JSObject state(Context c) {
        SharedPreferences p = prefs(c);
        String key = owner(c);
        JSObject s = new JSObject();
        s.put("owner", key);
        s.put("name", p.getString(key + ".name", ""));
        s.put("takenDay", p.getString(key + ".taken", ""));
        s.put("revision", p.getString(key + ".revision", ""));
        s.put("waterAlerts", p.getBoolean(key + ".waterAlerts", true));
        s.put("proteinAlerts", p.getBoolean(key + ".proteinAlerts", true));
        s.put("permission", c.getSystemService(NotificationManager.class).areNotificationsEnabled());
        s.put("waterAllowed", allowed(c, WATER));
        s.put("proteinAllowed", allowed(c, PROTEIN));
        s.put("allowed", allowed(c, CHANNEL));
        return s;
    }

    static void sync(Context c, String key, String date, int protein, int goal, int water, int waterGoal, String rda) {
        prefs(c).edit().putString("active", key).putString("date", date)
                .putInt("protein", protein).putInt("goal", goal)
                .putInt("water", water).putInt("waterGoal", waterGoal).putString("rda", rda).apply();
        refresh(c);
    }

    static void configure(Context c, String key, String name, boolean waterAlerts, boolean proteinAlerts) {
        SharedPreferences p = prefs(c);
        SharedPreferences.Editor editor = p.edit().putBoolean(key + ".waterAlerts", waterAlerts)
                .putBoolean(key + ".proteinAlerts", proteinAlerts);
        if (!name.equals(p.getString(key + ".name", ""))) {
            editor.putString(key + ".name", name).remove(key + ".taken")
                    .putString(key + ".revision", UUID.randomUUID().toString());
        }
        editor.apply();
        refresh(c);
        DailyHealthPlugin.changed(c);
    }

    static boolean mark(Context c, String revision, String date, boolean taken) {
        SharedPreferences p = prefs(c);
        String key = owner(c);
        if (key.isEmpty() || p.getString(key + ".name", "").isEmpty()
                || !DailyStatus.current(p.getString(key + ".revision", ""), revision, date, today())) return false;
        boolean already = date.equals(p.getString(key + ".taken", ""));
        if (already == taken) return true;
        p.edit().putString(key + ".taken", taken ? date : "").apply();
        refresh(c);
        if (taken && allowed(c, CHANNEL)) {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            nm.notify(MED, base(c).setContentTitle("✅ Taken today")
                    .setColor(Color.rgb(26, 160, 91)).setTimeoutAfter(3000)
                    .setVisibility(NotificationCompat.VISIBILITY_SECRET).build());
            // Pre-O Android has no platform notification timeout.
            if (Build.VERSION.SDK_INT < 26) new Handler(Looper.getMainLooper()).postDelayed(() -> {
                if (owner(c).equals(key) && revision.equals(p.getString(key + ".revision", ""))
                        && date.equals(today()) && date.equals(p.getString(key + ".taken", ""))) nm.cancel(MED);
            }, 3000);
        }
        DailyHealthPlugin.changed(c);
        return true;
    }

    private static NotificationCompat.Builder base(Context c) {
        PendingIntent open = PendingIntent.getActivity(c, SUMMARY, new Intent(c, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), FLAGS);
        return new NotificationCompat.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_stat_health)
                .setContentIntent(open).setOnlyAlertOnce(true).setSilent(true).setShowWhen(false)
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE);
    }

    // The foreground step card remains visible if the phone collapses silent notifications.
    static String stepSummary(Context c) {
        SharedPreferences p = prefs(c);
        String key = owner(c);
        if (key.isEmpty()) return "";
        boolean sameDay = today().equals(p.getString("date", ""));
        String water = p.getBoolean(key + ".waterAlerts", true) && allowed(c, WATER) && p.getInt("waterGoal", 0) > 0
                ? new DailyStatus.Intake(true, sameDay, p.getInt("water", 0), p.getInt("waterGoal", 0)).title() : "";
        String protein = p.getBoolean(key + ".proteinAlerts", true) && allowed(c, PROTEIN) && p.getInt("goal", 0) > 0
                ? new DailyStatus.Intake(false, sameDay, p.getInt("protein", 0), p.getInt("goal", 0)).title() : "";
        return water.isEmpty() ? protein : protein.isEmpty() ? water : water + "\n" + protein;
    }

    static JSObject postedIntake(Context c) {
        boolean water = false, protein = false;
        for (android.service.notification.StatusBarNotification card :
                c.getSystemService(NotificationManager.class).getActiveNotifications()) {
            water |= card.getId() == WATER_ID;
            protein |= card.getId() == PROTEIN_ID;
        }
        JSObject result = new JSObject();
        result.put("water", water);
        result.put("protein", protein);
        return result;
    }

    static void testIntake(Context c) {
        // A manual test uses the real channel IDs, honours opt-outs and leaves the alarm alone.
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.cancel(WATER_ID);
        nm.cancel(PROTEIN_ID);
        refresh(c, true);
    }

    private static boolean showIntake(Context c, boolean enabled, DailyStatus.Intake intake, boolean alert) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        String channel = intake.water ? WATER : PROTEIN;
        int id = intake.water ? WATER_ID : PROTEIN_ID;
        if (!enabled || intake.goal <= 0 || !allowed(c, channel)) {
            nm.cancel(id);
            return false;
        }
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(channel,
                    intake.water ? "Water reminders" : "Protein reminders", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        PendingIntent open = PendingIntent.getActivity(c, id, new Intent(c, MainActivity.class)
                .setAction(Intent.ACTION_VIEW).setData(Uri.parse("opengym://nutrition"))
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), FLAGS);
        NotificationCompat.Builder card = new NotificationCompat.Builder(c, channel)
                .setSmallIcon(intake.water ? R.drawable.ic_stat_water : R.drawable.ic_stat_dumbbell)
                .setContentIntent(open).setContentTitle(intake.title()).setContentText(intake.detail())
                .setGroup(channel).setCategory(NotificationCompat.CATEGORY_REMINDER)
                .setColor(intake.pending() ? (intake.water ? 0xff1989cf : 0xffbc7221) : 0xff1aa05b)
                .setProgress(intake.goal, Math.min(intake.amount, intake.goal), false)
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setShowWhen(false)
                .setOngoing(intake.pending());
        if (!intake.water && today().equals(prefs(c).getString("date", ""))) {
            String rda = prefs(c).getString("rda", "");
            if (!rda.isEmpty()) card.setStyle(new NotificationCompat.BigTextStyle()
                    .bigText(intake.detail() + "\nDaily RDA\n" + rda));
        }
        if (alert) card.setDefaults(NotificationCompat.DEFAULT_SOUND | NotificationCompat.DEFAULT_VIBRATE);
        else card.setSilent(true).setOnlyAlertOnce(true);
        nm.notify(id, card.build());
        return intake.pending();
    }

    static void refresh(Context c) { refresh(c, false); }

    private static void refresh(Context c, boolean test) {
        SharedPreferences p = prefs(c);
        String key = owner(c);
        String name = p.getString(key + ".name", "");
        long now = System.currentTimeMillis();
        String date = StepLedger.day(now);
        boolean sameDay = date.equals(p.getString("date", ""));
        long scheduled = p.getLong("nextIntake", 0);
        boolean due = DailyStatus.inWindow(scheduled, now);
        boolean waterOn = !key.isEmpty() && p.getBoolean(key + ".waterAlerts", true);
        boolean proteinOn = !key.isEmpty() && p.getBoolean(key + ".proteinAlerts", true);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.cancel(SUMMARY); // Remove the combined progress card on upgrade.
        DailyStatus.Intake water = new DailyStatus.Intake(true, sameDay, p.getInt("water", 0), p.getInt("waterGoal", 0));
        DailyStatus.Intake protein = new DailyStatus.Intake(false, sameDay, p.getInt("protein", 0), p.getInt("goal", 0));
        boolean needWater = showIntake(c, waterOn, water, test || (due && water.pending()));
        boolean needProtein = showIntake(c, proteinOn, protein, test || (due && protein.pending()));
        StepService.refresh();
        AlarmManager alarms = c.getSystemService(AlarmManager.class);
        PendingIntent reminder = PendingIntent.getBroadcast(c, INTAKE,
                new Intent(c, DailyNotifications.class).setAction(REMIND), FLAGS);
        if (needWater || needProtein) {
            // Whichever arrives first (alarm, app resume or diary update) handles this slot once.
            long next = DailyStatus.nextReminder(now);
            p.edit().putLong("nextIntake", next).apply();
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, reminder);
        } else {
            p.edit().remove("nextIntake").apply();
            alarms.cancel(reminder);
        }
        PendingIntent wake = PendingIntent.getBroadcast(c, ROLLOVER,
                new Intent(c, DailyNotifications.class).setAction("gym.daily.MIDNIGHT"), FLAGS);
        boolean medicine = !key.isEmpty() && !name.isEmpty() && allowed(c, CHANNEL);
        if (medicine || (waterOn && allowed(c, WATER)) || (proteinOn && allowed(c, PROTEIN)))
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, DailyStatus.nextDay(now), wake);
        else alarms.cancel(wake);
        if (!medicine || !DailyStatus.due(name, p.getString(key + ".taken", ""), date)) {
            nm.cancel(MED);
            return;
        }
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Daily health", NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        String revision = p.getString(key + ".revision", "");
        // Unique intent identity prevents yesterday's button marking today's item.
        Intent mark = new Intent(c, DailyNotifications.class).setAction(TAKEN)
                .setData(Uri.parse("gym-daily://taken/" + revision + "/" + date))
                .putExtra("revision", revision).putExtra("date", date);
        PendingIntent action = PendingIntent.getBroadcast(c, MED, mark, FLAGS);
        nm.notify(MED, base(c).setContentTitle(name).setContentText("Daily reminder")
                .setVisibility(NotificationCompat.VISIBILITY_SECRET).setOngoing(true)
                .addAction(new NotificationCompat.Action.Builder(0, "Mark taken", action)
                        .setAuthenticationRequired(true).build()).build());
    }

    @Override public void onReceive(Context context, Intent intent) {
        if (TAKEN.equals(intent.getAction())) {
            boolean marked = mark(context, intent.getStringExtra("revision"), intent.getStringExtra("date"), true);
            if (marked && Build.VERSION.SDK_INT < 26) {
                // Keep the receiver alive until the pre-O confirmation has been removed.
                PendingResult pending = goAsync();
                new Handler(Looper.getMainLooper()).postDelayed(pending::finish, 3200);
            }
        } else {
            refresh(context);
            DailyHealthPlugin.changed(context);
        }
    }
}
