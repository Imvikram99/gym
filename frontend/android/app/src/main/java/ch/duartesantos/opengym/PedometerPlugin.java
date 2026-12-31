package ch.duartesantos.opengym;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.lang.ref.WeakReference;
import java.util.HashSet;
import com.getcapacitor.JSArray;

@CapacitorPlugin(name = "Pedometer", permissions = {
        @Permission(alias = "motion", strings = {Manifest.permission.ACTIVITY_RECOGNITION}),
        @Permission(alias = "alerts", strings = {Manifest.permission.POST_NOTIFICATIONS})
})
public class PedometerPlugin extends Plugin {
    private static WeakReference<PedometerPlugin> current = new WeakReference<>(null);

    @Override public void load() { current = new WeakReference<>(this); }
    @Override protected void handleOnDestroy() {
        if (current.get() == this) current.clear();
    }
    @Override protected void handleOnResume() {
        Context c = getContext();
        SharedPreferences p = StepService.prefs(c);
        if (StepService.running()) StepService.refresh();
        else if (p.getBoolean("autoRequested", false) && !p.getBoolean("manualPause", false)
                && StepService.motionAllowed(c) && StepService.notificationsAllowed(c)
                && StepService.supported(c) && !"sensor".equals(p.getString("problem", ""))) StepService.start(c);
        else changed();
    }

    static void changed() {
        PedometerPlugin plugin = current.get();
        if (plugin != null && plugin.hasListeners("change")) plugin.notifyListeners("change", plugin.snapshot());
    }

    private JSObject snapshot() {
        Context c = getContext();
        SharedPreferences p = StepService.prefs(c);
        JSObject state = new JSObject();
        JSObject days = new JSObject();
        String[] week = StepLedger.week(System.currentTimeMillis());
        for (String day : week) days.put(day, p.getLong(day, 0));
        state.put("days", days);
        state.put("today", week[6]);
        state.put("walkLeft", StepService.remaining(c));
        state.put("goal", p.getInt("goal", StepService.DEFAULT_GOAL));
        state.put("supported", StepService.supported(c));
        state.put("running", StepService.running());
        state.put("starting", StepService.starting);
        state.put("started", p.contains("enabled"));
        boolean lost = p.getBoolean("enabled", false) && !StepService.running() && !StepService.starting;
        state.put("problem", lost ? "interrupted" : p.getString("problem", ""));
        return state;
    }

    @PluginMethod public void status(PluginCall call) {
        getActivity().runOnUiThread(() -> call.resolve(snapshot()));
    }

    @PluginMethod public void autoStart(PluginCall call) {
        Context c = getContext();
        SharedPreferences p = StepService.prefs(c);
        // Migrate a deliberate Pause from builds which did not have a manualPause flag.
        boolean paused = p.getBoolean("manualPause", p.contains("enabled") && !p.getBoolean("enabled", false)
                && p.getString("problem", "").isEmpty());
        if (paused || !StepService.supported(c) || StepService.running() || StepService.starting) {
            call.resolve();
            return;
        }
        if (p.getBoolean("autoRequested", false)) {
            getActivity().runOnUiThread(() -> {
                if (StepService.motionAllowed(c) && StepService.notificationsAllowed(c)
                        && !"sensor".equals(p.getString("problem", ""))) StepService.start(c);
                call.resolve();
            });
            return;
        }
        begin(call);
    }

    @PluginMethod public void focusStatus(PluginCall call) {
        getActivity().runOnUiThread(() -> call.resolve(FocusService.status(getContext())));
    }

    @PluginMethod public void configureFocus(PluginCall call) {
        JSArray list = call.getArray("selected");
        if (list == null) { call.reject("Select apps first."); return; }
        HashSet<String> selected = new HashSet<>();
        for (int i = 0; i < list.length(); i++) {
            String name = list.optString(i);
            if (!FocusRules.APPS.containsKey(name)) { call.reject("Unsupported app."); return; }
            selected.add(name);
        }
        getActivity().runOnUiThread(() -> {
            FocusService.configure(getContext(), selected, call.getBoolean("daily", false));
            call.resolve(FocusService.status(getContext()));
        });
    }

    @PluginMethod public void focusAccess(PluginCall call) {
        try {
            getActivity().startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));
            call.resolve();
        } catch (RuntimeException e) { call.reject("Open Android Accessibility settings."); }
    }

    @PluginMethod public void begin(PluginCall call) {
        StepService.prefs(getContext()).edit().putBoolean("autoRequested", true).apply();
        if (!StepService.supported(getContext())) { call.resolve(snapshot()); return; }
        if (!StepService.motionAllowed(getContext())) requestPermissionForAlias("motion", call, "afterMotion");
        else afterMotion(call);
    }

    @PermissionCallback private void afterMotion(PluginCall call) {
        if (StepService.motionAllowed(getContext()) && Build.VERSION.SDK_INT >= 33
                && !StepService.notificationsAllowed(getContext())) {
            requestPermissionForAlias("alerts", call, "afterAlerts");
        } else afterAlerts(call);
    }

    @PermissionCallback private void afterAlerts(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            // A manual restart after a force-stop begins a fresh sensor baseline.
            if (!StepService.running() && !StepService.starting) {
                StepService.prefs(getContext()).edit().remove("raw").remove("timestamp").apply();
            }
            StepService.start(getContext());
            call.resolve(snapshot());
        });
    }

    @PluginMethod public void pauseCounting(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            StepService.pause(getContext(), null);
            call.resolve(snapshot());
        });
    }

    @PluginMethod public void setGoal(PluginCall call) {
        int goal = call.getInt("goal", 0);
        if (goal < 1 || goal > 100000) { call.reject("Choose a goal from 1 to 100,000 steps."); return; }
        getActivity().runOnUiThread(() -> {
            StepService.prefs(getContext()).edit().putInt("goal", goal).apply();
            StepService.refresh();
            call.resolve(snapshot());
        });
    }

    @PluginMethod public void openSettings(PluginCall call) {
        Context c = getContext();
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName()));
            if (StepService.motionAllowed(c) && Build.VERSION.SDK_INT >= 26 && !StepService.notificationsAllowed(c)) {
                intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, c.getPackageName());
            }
            getActivity().startActivity(intent);
            call.resolve();
        } catch (RuntimeException e) { call.reject("Open Android settings for Gym PPL."); }
    }
}
