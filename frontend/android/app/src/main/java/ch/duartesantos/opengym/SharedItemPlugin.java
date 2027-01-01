package ch.duartesantos.opengym;

import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Only plain text. Never load an external URL or attachment from a share. */
@CapacitorPlugin(name = "SharedItem")
public class SharedItemPlugin extends Plugin {
    @Override public void load() {
        if (getActivity() != null) receive(getActivity().getIntent());
    }

    @Override protected void handleOnNewIntent(Intent intent) {
        receive(intent);
    }

    private void receive(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction()) ||
                !"text/plain".equals(intent.getType())) return;
        CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        intent.removeExtra(Intent.EXTRA_TEXT);
        JSObject event = new JSObject();
        event.put("text", text != null && text.length() <= 12000 ? text.toString() : "");
        notifyListeners("received", event, true);
    }
}
