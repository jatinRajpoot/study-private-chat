package com.privateduochat.app;

import android.Manifest;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

public class LocationKeepAliveReceiver extends BroadcastReceiver {
    public static final String ACTION_KEEPALIVE_ALARM = "com.privateduochat.app.ACTION_KEEPALIVE_ALARM";
    public static final String ACTION_RESTART_SERVICE = "com.privateduochat.app.ACTION_RESTART_SERVICE";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null) return;
        SharedPreferences prefs = context.getSharedPreferences(BackgroundLocationService.PREFS_NAME, Context.MODE_PRIVATE);
        boolean enabled = prefs.getBoolean(BackgroundLocationService.KEY_BG_ENABLED, false);
        if (!enabled) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            boolean hasFine = context.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
            boolean hasCoarse = context.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
            if (!hasFine && !hasCoarse) return;
        }

        String action = intent != null ? intent.getAction() : "";
        String svcAction = ACTION_KEEPALIVE_ALARM.equals(action)
                ? BackgroundLocationService.ACTION_PING
                : BackgroundLocationService.ACTION_START;

        try {
            Intent svc = new Intent(context, BackgroundLocationService.class);
            svc.setAction(svcAction);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(svc);
            } else {
                context.startService(svc);
            }
        } catch (Exception ignored) {
            // On Android 14/15 if background location permission isn't granted, OS may reject FGS start from boot/background.
        }
    }
}
