package ch.duartesantos.opengym;

import android.accessibilityservice.AccessibilityService;
import android.app.KeyguardManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.view.accessibility.AccessibilityEvent;
import android.widget.Toast;
import com.getcapacitor.JSObject;
import java.util.Calendar;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;

/** User-enabled app timer. Only reads window package names and uses the Home action.
 * Does not request window contents, gestures, key events or usage history. */
public final class FocusService extends AccessibilityService {
    private static FocusService connected;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final FocusRules.Session session = new FocusRules.Session();
    private final Runnable tick = this::evaluate;
    private String current, beforeLock;
    private long checkpoint;
    private boolean listening;

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("gym_focus", MODE_PRIVATE);
    }

    private static Set<String> apps(Context c) {
        return prefs(c).getStringSet("apps", Collections.emptySet());
    }

    private static boolean daily(Context c) { return prefs(c).getBoolean("daily", false); }

    static void configure(Context c, Set<String> selected, boolean daily) {
        Set<String> allowed = new HashSet<>(selected);
        allowed.retainAll(FocusRules.APPS.keySet());
        if (connected != null) {
            connected.change(null);
            connected.beforeLock = null;
        }
        if (allowed.isEmpty() || daily) StepService.clearWalk(c);
        prefs(c).edit().putBoolean("daily", daily).putStringSet("apps", allowed).apply();
        if (allowed.isEmpty() && connected != null) connected.disableSelf();
    }

    static JSObject status(Context c) {
        JSObject s = new JSObject();
        JSObject choices = new JSObject();
        JSObject used = new JSObject();
        for (String pkg : FocusRules.APPS.keySet()) {
            choices.put(pkg, FocusRules.APPS.get(pkg));
            if (apps(c).contains(pkg)) used.put(pkg, usedToday(c, pkg, System.currentTimeMillis()));
        }
        s.put("choices", choices);
        s.put("selected", new JSONArray(apps(c)));
        s.put("daily", daily(c));
        s.put("used", used);
        s.put("connected", connected != null);
        s.put("steps", StepService.running() || StepService.starting);
        s.put("supported", StepService.supported(c));
        s.put("remaining", StepService.remaining(c));
        return s;
    }

    private static long usedToday(Context c, String pkg, long now) {
        SharedPreferences p = prefs(c);
        return StepLedger.day(now).equals(p.getString("date." + pkg, "")) ? p.getLong("ms." + pkg, 0) : 0;
    }

    private long charge(long now) {
        long wall = System.currentTimeMillis();
        Calendar midnight = Calendar.getInstance();
        midnight.setTimeInMillis(wall);
        midnight.set(Calendar.HOUR_OF_DAY, 0);
        midnight.set(Calendar.MINUTE, 0);
        midnight.set(Calendar.SECOND, 0);
        midnight.set(Calendar.MILLISECOND, 0);
        long used = FocusRules.dailyUsed(usedToday(this, current, wall), now - checkpoint,
                wall - midnight.getTimeInMillis());
        checkpoint = now;
        prefs(this).edit().putString("date." + current, StepLedger.day(wall))
                .putLong("ms." + current, used).apply();
        return FocusRules.LIMIT - used;
    }

    private boolean awake() {
        return getSystemService(PowerManager.class).isInteractive()
                && !getSystemService(KeyguardManager.class).isKeyguardLocked();
    }

    private final BroadcastReceiver screen = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent intent) {
            if (Intent.ACTION_SCREEN_OFF.equals(intent.getAction())) {
                beforeLock = current;
                change(null);
            } else if (beforeLock != null && awake()) {
                String resume = beforeLock;
                beforeLock = null;
                change(resume);
            }
        }
    };

    @Override protected void onServiceConnected() {
        connected = this;
        if (!listening) {
            IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF);
            f.addAction(Intent.ACTION_SCREEN_ON);
            f.addAction(Intent.ACTION_USER_PRESENT);
            if (Build.VERSION.SDK_INT >= 33) registerReceiver(screen, f, RECEIVER_NOT_EXPORTED);
            else registerReceiver(screen, f);
            listening = true;
        }
    }

    @Override public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED || !awake()) return;
        CharSequence pkg = event.getPackageName();
        if (pkg == null) return;
        String name = pkg.toString();
        beforeLock = null;
        String next = FocusRules.APPS.containsKey(name) && apps(this).contains(name) ? name : null;
        if (next == null ? current != null : !next.equals(current)) change(next);
    }

    private void change(String next) {
        handler.removeCallbacks(tick);
        long now = SystemClock.elapsedRealtime();
        if (current != null && daily(this)) charge(now);
        current = next;
        checkpoint = now;
        session.foreground(next != null, now);
        if (next != null) evaluate();
    }

    private void evaluate() {
        if (current == null || !awake()) { change(null); return; }
        boolean daily = daily(this);
        if (!daily && !StepService.running() && StepService.remaining(this) == 0) { change(null); return; }
        long now = SystemClock.elapsedRealtime();
        long left = daily ? charge(now) : StepService.remaining(this) > 0 ? 0 : session.remaining(now);
        if (left > 0) {
            // Checkpoint daily totals, and split an active session at local midnight.
            long wall = System.currentTimeMillis();
            handler.postDelayed(tick, daily ? Math.min(left, Math.min(30000L, DailyStatus.nextDay(wall) - wall)) : left);
            return;
        }
        if (!daily) StepService.lockForWalk();
        String message = daily ? "Daily limit reached. Try again tomorrow."
                : !StepService.running() ? "Resume counting in Gym PPL to finish your walk."
                : "Walk " + StepService.remaining(this) + " more steps to unlock your apps.";
        if (performGlobalAction(GLOBAL_ACTION_HOME)) {
            change(null);
            Toast.makeText(this, message, Toast.LENGTH_LONG).show();
        } else handler.postDelayed(tick, 1000);
    }

    static void stepsPaused() {
        if (connected != null && !daily(connected)) connected.change(null);
    }

    static void unlocked(Context c) {
        if (connected != null && !daily(c)) {
            connected.change(null);
            Toast.makeText(c, "1,000 steps complete. Your apps are unlocked.", Toast.LENGTH_LONG).show();
        }
    }

    @Override public void onInterrupt() { change(null); }

    @Override public void onDestroy() {
        change(null);
        if (listening) unregisterReceiver(screen);
        if (connected == this) connected = null;
        super.onDestroy();
    }
}
