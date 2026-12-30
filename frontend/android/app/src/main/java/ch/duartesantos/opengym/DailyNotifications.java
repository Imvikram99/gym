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
    private static final String TAKEN = "gym.daily.TAKEN";
    private static final int SUMMARY = 4781, MED = 4782, ROLLOVER = 4783;
    private static final int FLAGS = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("gym_daily_health", Context.MODE_PRIVATE);
    }

    private static String today() { return StepLedger.day(System.currentTimeMillis()); }

    private static String owner(Context c) { return prefs(c).getString("active", ""); }

    static boolean allowed(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (!nm.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT < 26) return true;
        NotificationChannel channel = nm.getNotificationChannel(CHANNEL);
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
        s.put("keep", p.getBoolean(key + ".keep", false));
        s.put("allowed", allowed(c));
        return s;
    }

    static void sync(Context c, String key, String date, int protein, int goal, int water, int waterGoal) {
        prefs(c).edit().putString("active", key).putString("date", date)
                .putInt("protein", protein).putInt("goal", goal)
                .putInt("water", water).putInt("waterGoal", waterGoal).apply();
        refresh(c);
        StepService.refresh();
    }

    static void configure(Context c, String key, String name, boolean keep) {
        SharedPreferences p = prefs(c);
        SharedPreferences.Editor editor = p.edit().putBoolean(key + ".keep", keep);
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
        if (taken && allowed(c)) {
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

    static String progress(Context c) {
        SharedPreferences p = prefs(c);
        if (owner(c).isEmpty() || p.getInt("goal", 0) <= 0) return "";
        return DailyStatus.progress(p.getString("date", ""), today(), p.getInt("protein", 0),
                p.getInt("goal", 0), p.getInt("water", 0), p.getInt("waterGoal", 0));
    }

    private static NotificationCompat.Builder base(Context c) {
        PendingIntent open = PendingIntent.getActivity(c, SUMMARY, new Intent(c, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), FLAGS);
        return new NotificationCompat.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_stat_health)
                .setContentIntent(open).setOnlyAlertOnce(true).setSilent(true).setShowWhen(false)
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE);
    }

    static void refresh(Context c) {
        SharedPreferences p = prefs(c);
        String key = owner(c);
        String name = p.getString(key + ".name", "");
        boolean keep = !key.isEmpty() && p.getBoolean(key + ".keep", false);
        boolean enabled = keep || (!key.isEmpty() && !name.isEmpty());
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        AlarmManager alarms = c.getSystemService(AlarmManager.class);
        PendingIntent wake = PendingIntent.getBroadcast(c, ROLLOVER,
                new Intent(c, DailyNotifications.class).setAction("gym.daily.MIDNIGHT"), FLAGS);
        if (enabled) {
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel ch = new NotificationChannel(CHANNEL, "Daily health", NotificationManager.IMPORTANCE_LOW);
                ch.setShowBadge(false);
                nm.createNotificationChannel(ch);
            }
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, DailyStatus.nextDay(System.currentTimeMillis()), wake);
        } else alarms.cancel(wake);
        if (!enabled || !allowed(c)) {
            nm.cancel(SUMMARY);
            nm.cancel(MED);
            return;
        }
        String line = progress(c);
        if (keep && !StepService.running() && !line.isEmpty()) {
            nm.notify(SUMMARY, base(c).setContentTitle("Daily progress").setContentText(line)
                    .setStyle(new NotificationCompat.BigTextStyle().bigText(line)).setOngoing(true).build());
        } else nm.cancel(SUMMARY);

        String date = today();
        if (!DailyStatus.due(name, p.getString(key + ".taken", ""), date)) {
            nm.cancel(MED);
            return;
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
            StepService.refresh();
            DailyHealthPlugin.changed(context);
        }
    }
}
