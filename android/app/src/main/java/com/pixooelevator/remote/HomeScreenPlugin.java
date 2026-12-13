package com.pixooelevator.remote;

import android.content.Intent;
import android.content.pm.ResolveInfo;
import android.provider.Settings;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.List;

// The way out when the elevator is the phone's home screen.
@CapacitorPlugin(name = "HomeScreen")
public class HomeScreenPlugin extends Plugin {

    // Opens the phone's normal home screen app (any home app that isn't this
    // one). Pressing Home afterwards comes back to the elevator, as long as it
    // is still the default home app.
    @PluginMethod
    public void exitToPhone(PluginCall call) {
        Intent home = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
        List<ResolveInfo> homeApps = getContext().getPackageManager().queryIntentActivities(home, 0);
        for (ResolveInfo app : homeApps) {
            String pkg = app.activityInfo.packageName;
            if (pkg.equals(getContext().getPackageName())) continue;
            Intent open = new Intent(Intent.ACTION_MAIN)
                .addCategory(Intent.CATEGORY_HOME)
                .setClassName(pkg, app.activityInfo.name)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(open);
            call.resolve();
            return;
        }
        // No other home app found: open Android's settings instead.
        getActivity().startActivity(new Intent(Settings.ACTION_SETTINGS));
        call.resolve();
    }

    // Opens Android's "default home app" setting, to make the elevator the
    // home screen, or to switch back to the normal one.
    @PluginMethod
    public void openHomeSettings(PluginCall call) {
        try {
            getActivity().startActivity(new Intent(Settings.ACTION_HOME_SETTINGS));
        } catch (Exception e) {
            getActivity().startActivity(new Intent(Settings.ACTION_SETTINGS));
        }
        call.resolve();
    }
}
