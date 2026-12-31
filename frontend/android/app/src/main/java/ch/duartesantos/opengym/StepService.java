package ch.duartesantos.opengym;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import androidx.core.app.NotificationCompat;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/** One device-local listener. No GPS, periodic alarms, WebView or wake lock required. */
public class StepService extends Service implements SensorEventListener {
    static final String CHANNEL = "gym-steps";
    private static final int ID = 4701;
    private static final String PAUSE = "pause";
    static final int DEFAULT_GOAL = 8000;
    // Service, sensor, receiver and bridge actions all run on the main thread.
    private static StepService active;
    static boolean starting;
    private final StepLedger ledger = new StepLedger();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private boolean scheduled;
    private final Runnable publish = () -> { scheduled = false; publish(); };
    private SensorManager sensors;
    private int bootId;
    private int walkLeft;
    private long lockedAt;

    static int remaining(Context c) {
        return active != null ? active.walkLeft : prefs(c).getInt("walkLeft", 0);
    }

    private static final String WALK_CHANNEL = "gym-walk-reminders";
    private static final int WALK_ID = 4702;
    private long timerEnd;
    private final Runnable timer = this::checkTimer;

    static long timerLeft() {
        return active == null ? 0 : FocusRules.remaining(active.timerEnd, SystemClock.elapsedRealtime());
    }

    static boolean startTimer() {
        if (active == null) return false;
        if (active.walkLeft == 0 && active.timerEnd == 0) {
            active.timerEnd = SystemClock.elapsedRealtime() + FocusRules.LIMIT;
            active.getSystemService(NotificationManager.class).cancel(WALK_ID);
            active.checkTimer();
            active.publish();
        }
        return true;
    }

    private void checkTimer() {
        if (active != this || timerEnd == 0) return;
        handler.removeCallbacks(timer);
        long wait = timerLeft();
        if (wait > 0) {
            handler.postDelayed(timer, wait);
            return;
        }
        lockedAt = timerEnd * 1000000L;
        timerEnd = 0;
        walkLeft = FocusRules.STEPS;
        publish();
        if (active == this) walkAlert("Time for a walk", "10 minutes are up. Take 1,000 steps.");
    }

    private void walkAlert(String title, String body) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (!notificationsAllowed(this)) return;
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel(
                WALK_CHANNEL, "Walk reminders", NotificationManager.IMPORTANCE_DEFAULT));
        PendingIntent open = PendingIntent.getActivity(this, WALK_ID, new Intent(this, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        nm.notify(WALK_ID, new NotificationCompat.Builder(this, WALK_CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_steps).setContentTitle(title).setContentText(body)
                .setContentIntent(open).setAutoCancel(true).setVisibility(NotificationCompat.VISIBILITY_PRIVATE).build());
    }

    static void clearWalk(Context c) {
        c.getSystemService(NotificationManager.class).cancel(WALK_ID);
        if (active != null) {
            active.handler.removeCallbacks(active.timer);
            active.timerEnd = 0;
            active.walkLeft = 0;
            active.lockedAt = 0;
            active.publish();
        } else prefs(c).edit().remove("walkLeft").remove("lockedAt").remove("timerEnd").apply();
    }
    private boolean registered;
    private final BroadcastReceiver clock = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) { checkTimer(); publish(); }
    };

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("gym_pedometer", MODE_PRIVATE);
    }

    static boolean running() { return active != null; }

    static boolean supported(Context c) {
        PackageManager pm = c.getPackageManager();
        return pm.hasSystemFeature(PackageManager.FEATURE_SENSOR_STEP_COUNTER)
                || pm.hasSystemFeature(PackageManager.FEATURE_SENSOR_STEP_DETECTOR);
    }

    static boolean motionAllowed(Context c) {
        return Build.VERSION.SDK_INT < 29 || c.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION)
                == PackageManager.PERMISSION_GRANTED;
    }

    static boolean notificationsAllowed(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (!nm.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT < 26) return true;
        NotificationChannel ch = nm.getNotificationChannel(CHANNEL);
        return ch == null || ch.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    static void start(Context c) {
        if (running() || starting) return;
        if (!motionAllowed(c) || !notificationsAllowed(c) || !supported(c)) {
            pause(c, "permission");
            return;
        }
        prefs(c).edit().putBoolean("enabled", true).remove("manualPause").remove("problem").apply();
        starting = true;
        Intent intent = new Intent(c, StepService.class);
        try {
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(intent);
            else c.startService(intent);
        } catch (RuntimeException e) {
            pause(c, "interrupted");
        }
    }

    static void pause(Context c, String problem) {
        starting = false;
        if (active != null) {
            active.timerEnd = 0;
            active.save();
            active.detach();
        }
        prefs(c).edit().putBoolean("enabled", false).putBoolean("manualPause", problem == null).putString("problem", problem)
                .remove("raw").remove("timestamp").apply();
        c.stopService(new Intent(c, StepService.class));
        DailyNotifications.refresh(c);
        PedometerPlugin.changed();
    }

    static void refresh() {
        if (active != null) active.publish();
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        starting = false;
        SharedPreferences p = prefs(this);
        if ((intent != null && PAUSE.equals(intent.getAction())) || !p.getBoolean("enabled", false)) {
            pause(this, null);
            return START_NOT_STICKY;
        }
        if (running()) return START_STICKY;
        if (!motionAllowed(this) || !notificationsAllowed(this)) {
            pause(this, "permission");
            return START_NOT_STICKY;
        }
        try {
            bootId = Settings.Global.getInt(getContentResolver(), Settings.Global.BOOT_COUNT, -1);
            ledger.boot = p.getInt("boot", -1);
            walkLeft = p.getInt("walkLeft", 0);
            timerEnd = ledger.boot == bootId && bootId >= 0 ? p.getLong("timerEnd", 0) : 0;
            lockedAt = ledger.boot == bootId && bootId >= 0 ? p.getLong("lockedAt", 0) : 0;
            if (bootId >= 0) {
                ledger.last = p.getLong("raw", -1);
                ledger.timestamp = p.getLong("timestamp", -1);
            }
            for (String day : StepLedger.week(System.currentTimeMillis())) {
                if (p.contains(day)) ledger.days.put(day, p.getLong(day, 0));
            }
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel ch = new NotificationChannel(CHANNEL, getString(R.string.steps_channel),
                        NotificationManager.IMPORTANCE_LOW);
                ch.setShowBadge(false);
                getSystemService(NotificationManager.class).createNotificationChannel(ch);
            }
            if (Build.VERSION.SDK_INT >= 34) startForeground(ID, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH);
            else startForeground(ID, notification());
            sensors = getSystemService(SensorManager.class);
            if (!listen(Sensor.TYPE_STEP_COUNTER) && !listen(Sensor.TYPE_STEP_DETECTOR)) {
                pause(this, "sensor");
                return START_NOT_STICKY;
            }
            IntentFilter times = new IntentFilter(Intent.ACTION_DATE_CHANGED);
            times.addAction(Intent.ACTION_SCREEN_ON);
            times.addAction(Intent.ACTION_TIME_CHANGED);
            times.addAction(Intent.ACTION_TIMEZONE_CHANGED);
            if (Build.VERSION.SDK_INT >= 33) registerReceiver(clock, times, RECEIVER_NOT_EXPORTED);
            else registerReceiver(clock, times);
            registered = true;
            active = this;
            checkTimer();
            DailyNotifications.refresh(this);
            PedometerPlugin.changed();
            return START_STICKY;
        } catch (RuntimeException e) {
            pause(this, "interrupted");
            return START_NOT_STICKY;
        }
    }

    private boolean listen(int type) {
        Sensor sensor = sensors.getDefaultSensor(type);
        return sensor != null && sensors.registerListener(this, sensor, SensorManager.SENSOR_DELAY_NORMAL);
    }

    @Override public void onSensorChanged(SensorEvent event) {
        if (active != this || event.values.length == 0 || !Float.isFinite(event.values[0])) return;
        if (timerEnd > 0 && timerLeft() == 0) checkTimer();
        // Android batches while asleep. Use the last step's time, not the delivery time.
        long lag = Math.max(0L, SystemClock.elapsedRealtimeNanos() - event.timestamp);
        long at = System.currentTimeMillis() - lag / 1_000_000L;
        boolean first = ledger.last < 0 && event.sensor.getType() == Sensor.TYPE_STEP_COUNTER;
        long previous = ledger.timestamp;
        long delta = ledger.accept(bootId, event.timestamp, (long)event.values[0],
                event.sensor.getType() == Sensor.TYPE_STEP_DETECTOR, StepLedger.day(at));
        if (walkLeft > 0 && delta > 0) {
            walkLeft = FocusRules.afterSteps(walkLeft, delta, previous, event.timestamp, lockedAt);
            if (walkLeft == 0) {
                lockedAt = 0;
                publish();
                walkAlert("Walk complete", "You finished 1,000 new steps.");
                return;
            }
        }
        if (first) save();
        // Coalesce writes, notification refreshes and bridge events while walking.
        if (!scheduled) scheduled = handler.postDelayed(publish, 3000);
    }

    @Override public void onAccuracyChanged(Sensor sensor, int accuracy) {}

    private void save() {
        SharedPreferences p = prefs(this);
        SharedPreferences.Editor edit = p.edit().putLong("raw", ledger.last)
                .putInt("boot", ledger.boot).putLong("timestamp", ledger.timestamp)
                .putLong("timerEnd", timerEnd).putInt("walkLeft", walkLeft).putLong("lockedAt", lockedAt);
        Set<String> week = new HashSet<>(Arrays.asList(StepLedger.week(System.currentTimeMillis())));
        ledger.days.keySet().retainAll(week);
        for (String key : p.getAll().keySet()) {
            if (key.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}") && !week.contains(key)) edit.remove(key);
        }
        for (String day : ledger.days.keySet()) edit.putLong(day, ledger.days.get(day));
        edit.apply();
    }

    private void publish() {
        if (active != this) return;
        if (!motionAllowed(this) || !notificationsAllowed(this)) {
            pause(this, "permission");
            return;
        }
        save();
        getSystemService(NotificationManager.class).notify(ID, notification());
        PedometerPlugin.changed();
    }

    private Notification notification() {
        int goal = prefs(this).getInt("goal", DEFAULT_GOAL);
        long count = ledger.days.getOrDefault(StepLedger.day(System.currentTimeMillis()), 0L);
        int flags = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent open = PendingIntent.getActivity(this, ID, new Intent(this, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), flags);
        PendingIntent pause = PendingIntent.getService(this, ID, new Intent(this, StepService.class).setAction(PAUSE), flags);
        String details = walkLeft > 0 ? walkLeft + " steps left in your walk"
                : getString(R.string.steps_progress, goal);
        NotificationCompat.Builder card = new NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_steps).setContentIntent(open)
                .setContentTitle(getString(R.string.steps_today, count))
                .setContentText(details)
                .setProgress(goal, (int)Math.min(count, goal), false)
                .setPriority(NotificationCompat.PRIORITY_LOW).setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
                .setOngoing(true).setOnlyAlertOnce(true).setSilent(true).setShowWhen(false)
                .addAction(0, getString(R.string.steps_pause), pause);
        if (timerEnd > 0) card.setContentText("Until your walk break").setWhen(System.currentTimeMillis()
                + FocusRules.remaining(timerEnd, SystemClock.elapsedRealtime())).setShowWhen(true)
                .setUsesChronometer(true).setChronometerCountDown(true);
        return card.build();
    }

    private void detach() {
        handler.removeCallbacks(timer);
        handler.removeCallbacks(publish);
        if (sensors != null) sensors.unregisterListener(this);
        if (registered) unregisterReceiver(clock);
        registered = false;
        if (active == this) active = null;
        stopForeground(STOP_FOREGROUND_REMOVE);
    }

    @Override public void onDestroy() {
        if (active == this) save();
        detach();
        DailyNotifications.refresh(this);
        PedometerPlugin.changed();
        super.onDestroy();
    }
}
