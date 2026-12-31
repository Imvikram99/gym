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
import org.json.JSONArray;
import android.widget.Toast;

/** Local daily notifications. No server, step sensor or open WebView required. */
public final class DailyNotifications extends BroadcastReceiver {
    private static final String CHANNEL = "gym-daily-health";
    private static final String WATER = "gym-water", PROTEIN = "gym-protein";
    private static final String REMIND = "gym.daily.INTAKE";
    private static final int INTAKE = 4784, WATER_ID = 4785, PROTEIN_ID = 4786;
    private static final String GLASS = "gym.daily.GLASS";
    private static final int SLOTS = 8;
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

    // Slot zero keeps the original v10 preference keys and notification id.
    private static String slot(String key, int i) { return i == 0 ? key : key + ".reminder." + i; }
    private static int medId(int i) { return i == 0 ? MED : 4810 + i; }

    static boolean validExtras(JSONArray extras) {
        if (extras.length() >= SLOTS) return false;
        for (int i = 0; i < extras.length(); i++)
            if (!(extras.opt(i) instanceof String) || extras.optString(i).length() > 64) return false;
        return true;
    }

    static boolean anyExtra(JSONArray extras) {
        if (extras == null) return false;
        for (int i = 0; i < extras.length(); i++) if (!extras.optString(i).trim().isEmpty()) return true;
        return false;
    }

    private static String glassKey(String key, String day) { return key + ".glasses." + day; }

    private static DailyStatus.Intake water(SharedPreferences p, String day) {
        boolean same = day.equals(p.getString("date", ""));
        int total = DailyStatus.waterTotal(same, p.getInt("water", 0), p.getInt("imported", 0),
                p.getInt(glassKey(p.getString("active", ""), day), 0));
        return new DailyStatus.Intake(true, true, total, p.getInt("waterGoal", 0));
    }

    static JSObject state(Context c) {
        SharedPreferences p = prefs(c);
        String key = owner(c);
        JSObject s = new JSObject();
        s.put("owner", key);
        s.put("name", p.getString(key + ".name", ""));
        s.put("takenDay", p.getString(key + ".taken", ""));
        s.put("revision", p.getString(key + ".revision", ""));
        JSONArray extras = new JSONArray();
        for (int i = 1; i < SLOTS; i++) {
            String k = slot(key, i);
            JSObject item = new JSObject();
            item.put("name", p.getString(k + ".name", ""));
            item.put("takenDay", p.getString(k + ".taken", ""));
            item.put("revision", p.getString(k + ".revision", ""));
            extras.put(item);
        }
        s.put("extras", extras);
        String prefix = glassKey(key, "");
        JSObject glasses = new JSObject();
        for (String k : p.getAll().keySet()) {
            if (k.startsWith(prefix)) glasses.put(k.substring(prefix.length()), p.getInt(k, 0));
        }
        s.put("glasses", glasses);
        s.put("waterAlerts", p.getBoolean(key + ".waterAlerts", true));
        s.put("proteinAlerts", p.getBoolean(key + ".proteinAlerts", true));
        s.put("permission", c.getSystemService(NotificationManager.class).areNotificationsEnabled());
        s.put("waterAllowed", allowed(c, WATER));
        s.put("proteinAllowed", allowed(c, PROTEIN));
        s.put("allowed", allowed(c, CHANNEL));
        return s;
    }

    static void sync(Context c, String key, String date, int protein, int goal, int water, int imported, int waterGoal, String rda) {
        prefs(c).edit().putString("active", key).putString("date", date)
                .putInt("protein", protein).putInt("goal", goal)
                .putInt("water", water).putInt("imported", imported).putInt("waterGoal", waterGoal).putString("rda", rda).apply();
        refresh(c);
    }

    static void configure(Context c, String key, String name, JSONArray extras, boolean waterAlerts, boolean proteinAlerts) {
        SharedPreferences p = prefs(c);
        SharedPreferences.Editor editor = p.edit().putBoolean(key + ".waterAlerts", waterAlerts)
                .putBoolean(key + ".proteinAlerts", proteinAlerts);
        for (int i = 0; i < (extras == null ? 1 : SLOTS); i++) {
            String k = slot(key, i);
            String next = i == 0 ? name : extras.optString(i - 1, "").trim();
            if (!next.equals(p.getString(k + ".name", ""))) {
                editor.putString(k + ".name", next).remove(k + ".taken")
                        .putString(k + ".revision", UUID.randomUUID().toString());
            }
        }
        editor.apply();
        refresh(c);
        DailyHealthPlugin.changed(c);
    }

    static boolean mark(Context c, String revision, String date, boolean taken) {
        SharedPreferences p = prefs(c);
        String profile = owner(c);
        if (profile.isEmpty()) return false;
        int i = 0;
        while (i < SLOTS && !DailyStatus.current(p.getString(slot(profile, i) + ".revision", ""),
                revision, date, today())) i++;
        if (i == SLOTS) return false;
        String key = slot(profile, i);
        int id = medId(i);
        if (p.getString(key + ".name", "").isEmpty()) return false;
        boolean already = date.equals(p.getString(key + ".taken", ""));
        if (already == taken) return true;
        p.edit().putString(key + ".taken", taken ? date : "").apply();
        refresh(c);
        if (taken && allowed(c, CHANNEL)) {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            nm.notify(id, base(c).setContentTitle("✅ Taken today")
                    .setColor(Color.rgb(26, 160, 91)).setTimeoutAfter(3000)
                    .setVisibility(NotificationCompat.VISIBILITY_SECRET).build());
            // Pre-O Android has no platform notification timeout.
            if (Build.VERSION.SDK_INT < 26) new Handler(Looper.getMainLooper()).postDelayed(() -> {
                if (owner(c).equals(profile) && revision.equals(p.getString(key + ".revision", ""))
                        && date.equals(today()) && date.equals(p.getString(key + ".taken", ""))) nm.cancel(id);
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
        DailyStatus.Intake w = water(p, today());
        DailyStatus.Intake pr = new DailyStatus.Intake(false, sameDay, p.getInt("protein", 0), p.getInt("goal", 0));
        String water = p.getBoolean(key + ".waterAlerts", true) && allowed(c, WATER) && w.pending() ? w.title() : "";
        String protein = p.getBoolean(key + ".proteinAlerts", true) && allowed(c, PROTEIN) && pr.pending() ? pr.title() : "";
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
        if (!enabled || !intake.pending() || !allowed(c, channel)) {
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
        if (intake.water) {
            String key = owner(c), day = today();
            int count = prefs(c).getInt(glassKey(key, day), 0);
            Intent glass = new Intent(c, DailyNotifications.class).setAction(GLASS)
                    .setData(new Uri.Builder().scheme("gym-daily").authority("glass")
                            .appendPath(key).appendPath(day).appendPath(String.valueOf(count)).build())
                    .putExtra("profile", key).putExtra("date", day).putExtra("count", count);
            card.addAction(new NotificationCompat.Action.Builder(R.drawable.ic_stat_water, "+250 ml",
                    PendingIntent.getBroadcast(c, WATER_ID, glass, FLAGS)).setAuthenticationRequired(true).build());
        }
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
        long now = System.currentTimeMillis();
        String date = StepLedger.day(now);
        boolean sameDay = date.equals(p.getString("date", ""));
        long scheduled = p.getLong("nextIntake", 0);
        boolean due = DailyStatus.inWindow(scheduled, now);
        boolean waterOn = !key.isEmpty() && p.getBoolean(key + ".waterAlerts", true);
        boolean proteinOn = !key.isEmpty() && p.getBoolean(key + ".proteinAlerts", true);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.cancel(SUMMARY); // Remove the combined progress card on upgrade.
        DailyStatus.Intake water = water(p, date);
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
        boolean medicine = false;
        boolean canPost = !key.isEmpty() && allowed(c, CHANNEL);
        for (int i = 0; i < SLOTS; i++) {
            String k = slot(key, i);
            String name = p.getString(k + ".name", "");
            int id = medId(i);
            medicine |= canPost && !name.isEmpty();
            if (!canPost || !DailyStatus.due(name, p.getString(k + ".taken", ""), date)) {
                nm.cancel(id);
            } else showMedicine(c, nm, name, p.getString(k + ".revision", ""), date, id);
        }
        if (medicine || (waterOn && allowed(c, WATER)) || (proteinOn && allowed(c, PROTEIN)))
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, DailyStatus.nextDay(now), wake);
        else alarms.cancel(wake);
    }

    static void celebrate(Context c, SharedPreferences p, String key, String goal) {
        String day = today();
        if (day.equals(p.getString(key, ""))) return;
        p.edit().putString(key, day).apply();
        Toast.makeText(c, "🎉 " + goal + " goal reached!", Toast.LENGTH_SHORT).show();
    }

    private static void showMedicine(Context c, NotificationManager nm, String name,
                                     String revision, String date, int id) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Daily health", NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        // Unique intent identity prevents yesterday's button marking today's item.
        Intent mark = new Intent(c, DailyNotifications.class).setAction(TAKEN)
                .setData(Uri.parse("gym-daily://taken/" + revision + "/" + date))
                .putExtra("revision", revision).putExtra("date", date);
        PendingIntent action = PendingIntent.getBroadcast(c, id, mark, FLAGS);
        nm.notify(id, base(c).setContentTitle(name).setContentText("Daily reminder")
                .setVisibility(NotificationCompat.VISIBILITY_SECRET).setOngoing(true)
                .addAction(new NotificationCompat.Action.Builder(0, "Mark taken", action)
                        .setAuthenticationRequired(true).build()).build());
    }

    @Override public void onReceive(Context context, Intent intent) {
        if (GLASS.equals(intent.getAction())) {
            SharedPreferences p = prefs(context);
            String profile = owner(context), day = today();
            String key = glassKey(profile, day);
            int count = p.getInt(key, 0);
            if (!DailyStatus.acceptGlass(profile, intent.getStringExtra("profile"),
                    intent.getStringExtra("date"), day, count, intent.getIntExtra("count", -1),
                    p.getBoolean(profile + ".waterAlerts", true), water(p, day))) return;
            p.edit().putInt(key, count + 1).apply();
            if (!water(p, day).pending()) celebrate(context, p, profile + ".waterWin", "Water");
            refresh(context);
            DailyHealthPlugin.changed(context);
        } else if (TAKEN.equals(intent.getAction())) {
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
