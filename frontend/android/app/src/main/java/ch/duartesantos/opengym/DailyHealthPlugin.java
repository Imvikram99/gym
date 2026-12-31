package ch.duartesantos.opengym;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.provider.Settings;
import android.net.Uri;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.lang.ref.WeakReference;

@CapacitorPlugin(name = "DailyHealth", permissions = {
        @Permission(alias = "alerts", strings = { Manifest.permission.POST_NOTIFICATIONS })
})
public class DailyHealthPlugin extends Plugin {
    private static WeakReference<DailyHealthPlugin> current = new WeakReference<>(null);
    @Override public void load() { current = new WeakReference<>(this); }
    @Override protected void handleOnDestroy() {
        if (current.get() == this) current.clear();
    }
    @Override protected void handleOnResume() {
        DailyNotifications.refresh(getContext());
        changed(getContext());
    }

    static void changed(Context c) {
        DailyHealthPlugin plugin = current.get();
        if (plugin != null && plugin.hasListeners("change"))
            plugin.notifyListeners("change", DailyNotifications.state(c));
    }

    @PluginMethod public void sync(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            Context c = getContext();
            DailyNotifications.sync(c, call.getString("owner", ""), call.getString("date", ""),
                    call.getInt("protein", 0), call.getInt("goal", 0),
                    call.getInt("water", 0), call.getInt("imported", 0), call.getInt("waterGoal", 2000), call.getString("rda", ""));
            call.resolve(DailyNotifications.state(c));
        });
    }

    @PluginMethod public void testIntake(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            Context c = getContext();
            String key = call.getString("owner", "");
            if (key.isEmpty() || !key.equals(DailyNotifications.state(c).optString("owner"))) {
                call.reject("Reopen Nutrition and try again.");
                return;
            }
            DailyNotifications.testIntake(c);
            // Android enqueues notifications asynchronously. Check what the system actually posted.
            new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() ->
                    call.resolve(DailyNotifications.postedIntake(c)), 1000);
        });
    }

    @PluginMethod public void configure(PluginCall call) {
        if ((call.getBoolean("waterAlerts", true) || call.getBoolean("proteinAlerts", true)
                || !call.getString("name", "").isEmpty() || DailyNotifications.anyExtra(call.getArray("extras")))
                && Build.VERSION.SDK_INT >= 33 && getContext().checkSelfPermission(
                Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissionForAlias("alerts", call, "afterPermission");
        } else afterPermission(call);
    }

    @PermissionCallback private void afterPermission(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            Context c = getContext();
            String key = call.getString("owner", "");
            String name = call.getString("name", "").trim();
            if (key.isEmpty() || !key.equals(DailyNotifications.state(c).optString("owner")) || name.length() > 64) {
                call.reject("Reopen the active profile and try again.");
                return;
            }
            org.json.JSONArray extras = call.getArray("extras");
            if (extras != null && !DailyNotifications.validExtras(extras)) {
                call.reject("Check the reminder names and try again.");
                return;
            }
            DailyNotifications.configure(c, key, name, extras, call.getBoolean("waterAlerts", true),
                    call.getBoolean("proteinAlerts", true));
            call.resolve(DailyNotifications.state(c));
        });
    }

    @PluginMethod public void taken(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            Context c = getContext();
            if (DailyNotifications.mark(c, call.getString("revision", ""), call.getString("date", ""),
                    call.getBoolean("taken", true))) call.resolve(DailyNotifications.state(c));
            else call.reject("This reminder changed. Check today's reminder again.");
        });
    }

    @PluginMethod public void settings(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            String app = getContext().getPackageName();
            if (Build.VERSION.SDK_INT >= 26) {
                try {
                    getActivity().startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                            .putExtra(Settings.EXTRA_APP_PACKAGE, app));
                    call.resolve();
                    return;
                } catch (RuntimeException ignored) {
                    // Some Android variants expose only the app details screen.
                }
            }
            try {
                getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:" + app)));
                call.resolve();
            } catch (RuntimeException e) {
                call.reject("Open Settings → Apps → Gym PPL → Notifications on your phone.");
            }
        });
    }
}
