package ch.duartesantos.opengym;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.ContentObserver;
import android.hardware.display.DisplayManager;
import android.location.Location;
import android.location.LocationManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.Display;
import androidx.core.app.NotificationCompat;
import androidx.core.location.LocationManagerCompat;
import com.getcapacitor.JSObject;

/** Device-only home zone. All state changes run on the main thread. */
public final class HomeBrightness extends BroadcastReceiver {
    private static final int ID = 4790;
    private static final String CHANNEL = "gym-home-brightness";
    private static final String ZONE = "gym.brightness.ZONE";
    private static final String CHECK = "gym.brightness.CHECK";
    private static final Handler main = new Handler(Looper.getMainLooper());
    private static ContentObserver observer;

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("gym_home_brightness", Context.MODE_PRIVATE);
    }

    private static boolean locationReady(Context c) {
        LocationManager lm = c.getSystemService(LocationManager.class);
        return BuildConfig.BACKGROUND_LOCATION && GymReminder.hasFine(c) && GymReminder.hasBackground(c)
                && lm != null && LocationManagerCompat.isLocationEnabled(lm);
    }

    private static boolean notificationsReady(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (!nm.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT < 26) return true;
        NotificationChannel channel = nm.getNotificationChannel(CHANNEL);
        return channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    private static PendingIntent zone(Context c) {
        // LocationManager fills in KEY_PROXIMITY_ENTERING on this explicit, private intent.
        return PendingIntent.getBroadcast(c, ID, new Intent(c, HomeBrightness.class).setAction(ZONE),
                (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0) | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static boolean register(Context c, double lat, double lng) {
        if (!locationReady(c)) return false;
        try {
            c.getSystemService(LocationManager.class).addProximityAlert(lat, lng,
                    HomeBrightnessRules.RADIUS_METRES, -1, zone(c));
            return true;
        } catch (RuntimeException unavailable) { return false; }
    }

    static boolean enable(Context c, Location fix) {
        long ageMs = SystemClock.elapsedRealtime() - fix.getElapsedRealtimeNanos() / 1000000L;
        if (!fix.hasAccuracy() || !HomeBrightnessRules.usableFix(ageMs, fix.getAccuracy())
                || !notificationsReady(c) || !register(c, fix.getLatitude(), fix.getLongitude())) return false;
        prefs(c).edit().putString("lat", Double.toString(fix.getLatitude()))
                .putString("lng", Double.toString(fix.getLongitude())).putBoolean("armed", true)
                .putBoolean("inside", true).putBoolean("warned", false).apply();
        monitor(c, true);
        return true;
    }

    static void disable(Context c) {
        prefs(c).edit().clear().apply();
        PendingIntent pi = zone(c);
        try { c.getSystemService(LocationManager.class).removeProximityAlert(pi); }
        catch (RuntimeException ignored) { /* permission revoked */ }
        pi.cancel();
        monitor(c, false);
    }

    static void resume(Context c, boolean restarting) {
        SharedPreferences p = prefs(c);
        if (!p.contains("lat")) return;
        if (restarting || !p.getBoolean("armed", false) || !locationReady(c)) {
            boolean armed = register(c, Double.parseDouble(p.getString("lat", "0")),
                    Double.parseDouble(p.getString("lng", "0")));
            p.edit().putBoolean("armed", armed).putBoolean("inside", false).apply();
        }
        monitor(c, p.getBoolean("inside", false));
    }

    private static int raw(Context c) {
        return Settings.System.getInt(c.getContentResolver(), Settings.System.SCREEN_BRIGHTNESS, -1);
    }

    // Public API 36.1 reports the actual slider position. The app also builds with SDK 36.0.
    private static int slider(Context c) {
        if (Build.VERSION.SDK_INT >= 36) {
            try {
                DisplayManager dm = c.getSystemService(DisplayManager.class);
                float value = (float) DisplayManager.class.getMethod("getBrightness", int.class, int.class)
                        .invoke(dm, Display.DEFAULT_DISPLAY, DisplayManager.class.getField("BRIGHTNESS_UNIT_PERCENTAGE").getInt(null));
                if (value >= 0 && value <= 100) return (int) value;
            } catch (ReflectiveOperationException | RuntimeException ignored) { /* use system setting */ }
        }
        return -1;
    }

    static boolean calibrate(Context c) {
        int value = raw(c);
        if (value <= 0 || value >= 255 || !prefs(c).contains("lat")) return false;
        prefs(c).edit().putInt("marker", value).apply();
        check(c);
        return true;
    }

    static JSObject state(Context c) {
        SharedPreferences p = prefs(c);
        JSObject s = new JSObject();
        int percent = slider(c);
        s.put("exact", percent >= 0);
        s.put("percent", percent >= 0 ? percent : HomeBrightnessRules.estimate(raw(c)));
        int marker = p.getInt("marker", 0);
        s.put("calibrated", percent < 0 && marker > 0);
        if (marker > 0) s.put("aboveMarker", raw(c) >= marker);
        s.put("enabled", p.contains("lat"));
        s.put("ready", locationReady(c) && p.getBoolean("armed", false));
        s.put("notifications", notificationsReady(c));
        s.put("inside", p.getBoolean("inside", false));
        return s;
    }

    private static void monitor(Context context, boolean inside) {
        Context c = context.getApplicationContext();
        AlarmManager alarms = c.getSystemService(AlarmManager.class);
        PendingIntent timer = PendingIntent.getBroadcast(c, ID, new Intent(c, HomeBrightness.class)
                .setAction(CHECK), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        if (inside) {
            if (observer == null) {
                observer = new ContentObserver(main) {
                    final Runnable settled = () -> check(c);
                    @Override public void onChange(boolean selfChange) {
                        main.removeCallbacks(settled);
                        main.postDelayed(settled, 1500);
                    }
                };
                c.getContentResolver().registerContentObserver(
                        Settings.System.getUriFor(Settings.System.SCREEN_BRIGHTNESS), false, observer);
            }
            // Fallback after process eviction. Never wake a sleeping phone for brightness.
            alarms.set(AlarmManager.ELAPSED_REALTIME, SystemClock.elapsedRealtime() + 15 * 60000L, timer);
        } else {
            alarms.cancel(timer);
            if (observer != null) c.getContentResolver().unregisterContentObserver(observer);
            observer = null;
        }
        check(c);
    }

    // A fresh fix outside the radius can arrive before Android delivers the exit broadcast.
    // Read only the existing fix, without requesting a GPS scan or recording a location trail.
    private static boolean clearlyOutside(Context c, SharedPreferences p) {
        try {
            Location last = GymReminderPlugin.lastKnown(c.getSystemService(LocationManager.class));
            if (last == null || !last.hasAccuracy() || !HomeBrightnessRules.usableFix(
                    SystemClock.elapsedRealtime() - last.getElapsedRealtimeNanos() / 1000000L, last.getAccuracy())) return false;
            float[] distance = new float[1];
            Location.distanceBetween(Double.parseDouble(p.getString("lat", "0")),
                    Double.parseDouble(p.getString("lng", "0")), last.getLatitude(), last.getLongitude(), distance);
            return distance[0] > HomeBrightnessRules.RADIUS_METRES + last.getAccuracy();
        } catch (SecurityException denied) { return true; }
    }

    private static void check(Context c) {
        SharedPreferences p = prefs(c);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        boolean inside = p.contains("lat") && p.getBoolean("inside", false) && locationReady(c);
        int percent = inside ? slider(c) : -1;
        int value = inside ? raw(c) : -1;
        int marker = percent >= 0 ? 0 : p.getInt("marker", 0);
        boolean high = HomeBrightnessRules.high(inside,
                percent >= 0 ? percent : HomeBrightnessRules.estimate(value), value, marker);
        if (!high || !notificationsReady(c) || clearlyOutside(c, p)) {
            nm.cancel(ID);
            if (p.getBoolean("warned", false)) p.edit().remove("warned").apply();
            return;
        }
        if (p.getBoolean("warned", false)) return;
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel(
                CHANNEL, "Home brightness", NotificationManager.IMPORTANCE_DEFAULT));
        PendingIntent open = PendingIntent.getActivity(c, ID, new Intent(Settings.ACTION_DISPLAY_SETTINGS),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        nm.notify(ID, new NotificationCompat.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_stat_brightness)
                .setContentTitle("Screen brightness is high")
                .setContentText("At home? Lower brightness below 25%. Tap for display settings.")
                .setContentIntent(open).setAutoCancel(true).setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                .setOnlyAlertOnce(true).build());
        p.edit().putBoolean("warned", true).apply();
    }

    @Override public void onReceive(Context c, Intent intent) {
        SharedPreferences p = prefs(c);
        if (!p.contains("lat")) return;
        if (ZONE.equals(intent.getAction())) {
            p.edit().putBoolean("inside", intent.getBooleanExtra(LocationManager.KEY_PROXIMITY_ENTERING, false)).apply();
        }
        resume(c, false);
    }
}
