package com.privateduochat.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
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
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.webkit.CookieManager;

import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.security.cert.X509Certificate;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import javax.net.ssl.HostnameVerifier;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;

public class BackgroundLocationService extends Service {
    public static final String ACTION_START = "com.privateduochat.app.ACTION_START_BG_LOC";
    public static final String ACTION_STOP = "com.privateduochat.app.ACTION_STOP_BG_LOC";
    public static final String ACTION_PING = "com.privateduochat.app.ACTION_PING_BG_LOC";

    public static final String PREFS_NAME = "duo_chat_prefs";
    public static final String KEY_SERVER_URL = "server_url";
    public static final String KEY_AUTH_COOKIE = "bg_auth_cookie";
    public static final String KEY_LOCATION_TOKEN = "bg_location_token";
    public static final String KEY_BG_ENABLED = "bg_loc_enabled";
    public static final String KEY_ACTIVE_PRESET = "active_launcher_preset";

    private static final String CHANNEL_ID = "study_bg_sync_channel";
    private static final int NOTIFICATION_ID = 4401;
    private static final int KEEPALIVE_ALARM_REQ = 4402;
    private static final int RESTART_ALARM_REQ = 4403;
    private static final long MIN_HTTP_POST_INTERVAL_MS = 4000L;
    private static final long HEARTBEAT_INTERVAL_MS = 20000L;
    private static final long DOZE_ALARM_INTERVAL_MS = 30000L;
    private int consecutiveAuthErrors = 0;

    public interface ForegroundCallback {
        void onServiceLocationJson(String json);
    }

    private static volatile ForegroundCallback foregroundCallback = null;
    private static volatile boolean activityInForeground = false;

    public static void setForegroundState(boolean inForeground, ForegroundCallback callback) {
        activityInForeground = inForeground;
        foregroundCallback = inForeground ? callback : null;
    }

    private LocationManager locationManager;
    private LocationListener locationListener;
    private Location bestCurrentLocation;
    private Location previousMotionLocation;
    private double kalmanLat = Double.NaN;
    private double kalmanLng = Double.NaN;
    private float kalmanVariance = -1f;
    private long kalmanTimestampMs = 0L;
    private float computedSpeedMps = 0f;
    private float computedBearingDeg = -1f;
    private String lastDispatchedMotionState = "stationary";
    private boolean locationUpdatesActive = false;

    private SensorManager sensorManager;
    private SensorEventListener stepSensorListener;
    private SensorEventListener compassSensorListener;
    private float compassHeadingDeg = -1f;
    private float lastSentCompassDeg = -1f;
    private long lastCompassDispatchAt = 0L;
    private final float[] rotMatrix = new float[9];
    private final float[] orientAngles = new float[3];
    private final float[] lastAccelVals = new float[3];
    private final float[] lastMagVals = new float[3];
    private boolean hasAccelVals = false;
    private boolean hasMagVals = false;
    private int sessionSteps = 0;
    private float initialStepCounterBase = -1f;
    private float accelFilteredMag = 9.81f;
    private long lastAccelStepAt = 0L;
    private final List<Long> recentStepTimestamps = new ArrayList<>();
    private long lastStepDispatchAt = 0L;

    private long lastHttpPostAt = 0L;
    private ExecutorService networkExecutor;
    private Handler mainHandler;
    private final Runnable heartbeatRunnable = new Runnable() {
        @Override
        public void run() {
            if (!isBgTrackingEnabled()) {
                stopSelf();
                return;
            }
            Location loc = bestCurrentLocation;
            if (loc == null && locationManager != null) {
                loc = getBestLastKnownLocation(locationManager);
                if (loc != null) {
                    bestCurrentLocation = loc;
                }
            }
            if (loc != null) {
                // Always post direct HTTP heartbeat even when in Study Area / foreground
                dispatchLocation(loc, true, true);
            }
            if (mainHandler != null) {
                mainHandler.postDelayed(this, HEARTBEAT_INTERVAL_MS);
            }
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        networkExecutor = Executors.newSingleThreadExecutor();
        mainHandler = new Handler(Looper.getMainLooper());
        createNotificationChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_START;

        if (ACTION_STOP.equals(action)) {
            setBgTrackingEnabled(false);
            cancelKeepAliveAlarm();
            stopTrackingResources();
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }

        if (!hasLocationPermissions()) {
            cancelKeepAliveAlarm();
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }

        if (ACTION_START.equals(action)) {
            setBgTrackingEnabled(true);
            consecutiveAuthErrors = 0;
        } else if (!isBgTrackingEnabled()) {
            cancelKeepAliveAlarm();
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }

        if (!promoteToForeground()) {
            stopSelf();
            return START_NOT_STICKY;
        }

        startTrackingResources();
        scheduleKeepAliveAlarm(DOZE_ALARM_INTERVAL_MS);

        if (ACTION_PING.equals(action)) {
            Location last = getBestLastKnownLocation(locationManager);
            if (last != null && isBetterLocation(last, bestCurrentLocation)) {
                bestCurrentLocation = last;
            }
            if (bestCurrentLocation != null) {
                dispatchLocation(bestCurrentLocation, true);
            }
        }

        mainHandler.removeCallbacks(heartbeatRunnable);
        mainHandler.postDelayed(heartbeatRunnable, HEARTBEAT_INTERVAL_MS);

        return START_STICKY;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        super.onTaskRemoved(rootIntent);
        // User swiped app from Recents — schedule immediate resurrection if background tracking is enabled
        if (isBgTrackingEnabled() && hasLocationPermissions()) {
            scheduleRestartAlarm(1500L);
        }
    }

    private void scheduleKeepAliveAlarm(long delayMs) {
        try {
            AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent i = new Intent(this, LocationKeepAliveReceiver.class);
            i.setAction(LocationKeepAliveReceiver.ACTION_KEEPALIVE_ALARM);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                flags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pi = PendingIntent.getBroadcast(this, KEEPALIVE_ALARM_REQ, i, flags);
            long triggerAt = SystemClock.elapsedRealtime() + delayMs;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
            } else {
                am.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
            }
        } catch (Exception ignored) {
        }
    }

    private void scheduleRestartAlarm(long delayMs) {
        try {
            AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent i = new Intent(this, LocationKeepAliveReceiver.class);
            i.setAction(LocationKeepAliveReceiver.ACTION_RESTART_SERVICE);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                flags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pi = PendingIntent.getBroadcast(this, RESTART_ALARM_REQ, i, flags);
            long triggerAt = SystemClock.elapsedRealtime() + delayMs;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
            } else {
                am.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
            }
        } catch (Exception ignored) {
        }
    }

    private void cancelKeepAliveAlarm() {
        try {
            AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            int flags = PendingIntent.FLAG_NO_CREATE;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                flags |= PendingIntent.FLAG_IMMUTABLE;
            }
            Intent i1 = new Intent(this, LocationKeepAliveReceiver.class);
            i1.setAction(LocationKeepAliveReceiver.ACTION_KEEPALIVE_ALARM);
            PendingIntent pi1 = PendingIntent.getBroadcast(this, KEEPALIVE_ALARM_REQ, i1, flags);
            if (pi1 != null) am.cancel(pi1);

            Intent i2 = new Intent(this, LocationKeepAliveReceiver.class);
            i2.setAction(LocationKeepAliveReceiver.ACTION_RESTART_SERVICE);
            PendingIntent pi2 = PendingIntent.getBroadcast(this, RESTART_ALARM_REQ, i2, flags);
            if (pi2 != null) am.cancel(pi2);
        } catch (Exception ignored) {
        }
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onDestroy() {
        if (mainHandler != null) {
            mainHandler.removeCallbacks(heartbeatRunnable);
        }
        stopTrackingResources();
        if (networkExecutor != null) {
            networkExecutor.shutdownNow();
            networkExecutor = null;
        }
        if (isBgTrackingEnabled() && hasLocationPermissions()) {
            scheduleRestartAlarm(2000L);
        }
        super.onDestroy();
    }

    private boolean isBgTrackingEnabled() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        return prefs.getBoolean(KEY_BG_ENABLED, false);
    }

    private void setBgTrackingEnabled(boolean enabled) {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        prefs.edit().putBoolean(KEY_BG_ENABLED, enabled).apply();
    }

    private boolean hasLocationPermissions() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Background Location Sync",
                    NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Keeps live GPS location synced while app is in background");
            channel.setShowBadge(false);
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.createNotificationChannel(channel);
            }
        }
    }

    private String getPresetTitle() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        String preset = prefs.getString(KEY_ACTIVE_PRESET, "study");
        if ("notes".equals(preset)) return "Notes";
        if ("calculator".equals(preset)) return "Calculator";
        if ("calendar".equals(preset)) return "Calendar";
        return "Study";
    }

    private boolean promoteToForeground() {
        try {
            Intent openIntent = new Intent(this, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                piFlags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pendingIntent = PendingIntent.getActivity(this, 0, openIntent, piFlags);

            Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                    ? new Notification.Builder(this, CHANNEL_ID)
                    : new Notification.Builder(this);

            Notification notification = builder
                    .setContentTitle(getPresetTitle())
                    .setContentText("Location sharing active")
                    .setSmallIcon(android.R.drawable.ic_menu_mylocation)
                    .setContentIntent(pendingIntent)
                    .setOngoing(true)
                    .build();

            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            } else {
                startForeground(NOTIFICATION_ID, notification);
            }
            return true;
        } catch (SecurityException se) {
            return false;
        } catch (Exception e) {
            return false;
        }
    }

    private void stopForegroundCompat() {
        try {
            if (Build.VERSION.SDK_INT >= 24) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                stopForeground(true);
            }
        } catch (Exception ignored) {
        }
    }

    @SuppressLint("MissingPermission")
    private Location getBestLastKnownLocation(LocationManager lm) {
        if (lm == null || !hasLocationPermissions()) return null;
        Location best = null;
        String[] providers = new String[]{
                LocationManager.GPS_PROVIDER,
                LocationManager.NETWORK_PROVIDER,
                LocationManager.PASSIVE_PROVIDER
        };
        for (String provider : providers) {
            try {
                Location cand = lm.getLastKnownLocation(provider);
                if (cand == null) continue;
                if (best == null || cand.getTime() > best.getTime()) {
                    best = cand;
                }
            } catch (Exception ignored) {
            }
        }
        return best;
    }

    @SuppressLint("MissingPermission")
    private void startTrackingResources() {
        if (locationManager == null) {
            locationManager = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        }
        if (locationManager == null) return;

        boolean gpsEnabled = false;
        boolean netEnabled = false;
        try {
            gpsEnabled = locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER);
        } catch (Exception ignored) {
        }
        try {
            netEnabled = locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
        } catch (Exception ignored) {
        }

        Location lastBest = getBestLastKnownLocation(locationManager);
        if (lastBest != null && isBetterLocation(lastBest, bestCurrentLocation)) {
            bestCurrentLocation = lastBest;
            dispatchLocation(lastBest, true);
        }

        if (!gpsEnabled && !netEnabled) {
            dispatchStatus("unavailable", "Device GPS / Location is turned off");
            return;
        }

        startStepSensor();
        startCompassSensor();

        if (locationUpdatesActive && locationListener != null) {
            return;
        }

        locationListener = new LocationListener() {
            @Override
            public void onLocationChanged(Location location) {
                if (isBetterLocation(location, bestCurrentLocation)) {
                    Location smoothed = applyKalmanFilter(location);
                    updateDerivedMotionFromLocation(smoothed);
                    bestCurrentLocation = smoothed;
                    String nextMotion = computeMotionState(smoothed, computeStepCadence());
                    boolean motionChanged = !nextMotion.equals(lastDispatchedMotionState);
                    dispatchLocation(smoothed, motionChanged, motionChanged);
                }
            }

            @Override
            public void onStatusChanged(String provider, int status, Bundle extras) {
            }

            @Override
            public void onProviderEnabled(String provider) {
            }

            @Override
            public void onProviderDisabled(String provider) {
            }
        };

        try {
            if (gpsEnabled) {
                locationManager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000L, 0f, locationListener, Looper.getMainLooper());
            }
            if (Build.VERSION.SDK_INT >= 31) {
                try {
                    if (locationManager.isProviderEnabled("fused")) {
                        locationManager.requestLocationUpdates("fused", 1500L, 0f, locationListener, Looper.getMainLooper());
                    }
                } catch (Exception ignored) {
                }
            }
            if (netEnabled) {
                locationManager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 3000L, 0f, locationListener, Looper.getMainLooper());
            }
            locationUpdatesActive = true;
        } catch (Exception e) {
            dispatchStatus("unavailable", "Could not start GPS updates: " + e.getMessage());
        }
    }

    private void stopTrackingResources() {
        stopStepSensor();
        stopCompassSensor();
        if (locationManager != null && locationListener != null) {
            try {
                locationManager.removeUpdates(locationListener);
            } catch (Exception ignored) {
            }
        }
        locationListener = null;
        locationUpdatesActive = false;
    }

    private double computeStepCadence() {
        long now = System.currentTimeMillis();
        long windowMs = 20000L;
        while (!recentStepTimestamps.isEmpty() && now - recentStepTimestamps.get(0) > windowMs) {
            recentStepTimestamps.remove(0);
        }
        if (recentStepTimestamps.size() < 2) return 0.0;
        long spanMs = Math.max(2000L, now - recentStepTimestamps.get(0));
        return (recentStepTimestamps.size() * 60000.0) / spanMs;
    }

    private void updateDerivedMotionFromLocation(Location next) {
        if (next == null) return;
        if (next.hasSpeed() && next.getSpeed() >= 0f) {
            computedSpeedMps = next.getSpeed();
        } else if (previousMotionLocation != null) {
            float dtSec = (next.getTime() - previousMotionLocation.getTime()) / 1000f;
            if (dtSec >= 0.5f && dtSec <= 60f) {
                float dist = previousMotionLocation.distanceTo(next);
                float accGate = next.hasAccuracy() && next.getAccuracy() > 40f ? 6f : 2f;
                if (dist >= accGate && dist < dtSec * 45f) {
                    computedSpeedMps = dist / dtSec;
                    computedBearingDeg = (previousMotionLocation.bearingTo(next) + 360f) % 360f;
                } else if (dist < accGate) {
                    computedSpeedMps = 0f;
                }
            }
        }
        if (next.hasBearing()) {
            computedBearingDeg = next.getBearing();
        }
        previousMotionLocation = next;
    }

    private String computeMotionState(Location loc, double cadence) {
        float speed = (loc != null && loc.hasSpeed()) ? loc.getSpeed() : computedSpeedMps;
        long now = System.currentTimeMillis();
        boolean steppedRecently = !recentStepTimestamps.isEmpty()
                && (now - recentStepTimestamps.get(recentStepTimestamps.size() - 1) <= 6000L);
        if (speed >= 5.5f) return "driving";
        if (speed >= 2.5f || cadence >= 135.0) return "running";
        if (steppedRecently || speed >= 0.55f || cadence >= 25.0) return "walking";
        return "stationary";
    }

    private Location applyKalmanFilter(Location raw) {
        if (raw == null) return null;
        float acc = raw.hasAccuracy() && raw.getAccuracy() > 0f ? Math.max(3f, raw.getAccuracy()) : 25f;
        long nowMs = raw.getTime() > 0L ? raw.getTime() : System.currentTimeMillis();

        if (kalmanVariance < 0f || Double.isNaN(kalmanLat) || Double.isNaN(kalmanLng)) {
            kalmanLat = raw.getLatitude();
            kalmanLng = raw.getLongitude();
            kalmanVariance = acc * acc;
            kalmanTimestampMs = nowMs;
            return raw;
        }

        long dtMs = Math.max(0L, nowMs - kalmanTimestampMs);
        // Reset filter on large jump (> 250m) or long gap (> 2 min)
        float[] distOut = new float[1];
        Location.distanceBetween(kalmanLat, kalmanLng, raw.getLatitude(), raw.getLongitude(), distOut);
        if (dtMs > 120000L || distOut[0] > 250f) {
            kalmanLat = raw.getLatitude();
            kalmanLng = raw.getLongitude();
            kalmanVariance = acc * acc;
            kalmanTimestampMs = nowMs;
            return raw;
        }

        if (dtMs > 0L) {
            float qMps = computedSpeedMps > 2.0f ? Math.min(15f, computedSpeedMps * 1.3f) : 1.5f;
            kalmanVariance += (dtMs / 1000f) * qMps * qMps;
            kalmanTimestampMs = nowMs;
        }

        float k = kalmanVariance / (kalmanVariance + acc * acc);
        kalmanLat += k * (raw.getLatitude() - kalmanLat);
        kalmanLng += k * (raw.getLongitude() - kalmanLng);
        kalmanVariance = Math.max(9f, (1f - k) * kalmanVariance);

        Location filtered = new Location(raw);
        filtered.setLatitude(kalmanLat);
        filtered.setLongitude(kalmanLng);
        filtered.setAccuracy((float) Math.sqrt(kalmanVariance));
        return filtered;
    }

    private boolean isBetterLocation(Location candidate, Location currentBest) {
        if (candidate == null) return false;
        if (currentBest == null) return true;

        float candAcc = candidate.hasAccuracy() ? candidate.getAccuracy() : 100f;
        float currAcc = currentBest.hasAccuracy() ? currentBest.getAccuracy() : 100f;
        long timeDelta = candidate.getTime() - currentBest.getTime();
        String candProv = candidate.getProvider() != null ? candidate.getProvider() : "";
        String currProv = currentBest.getProvider() != null ? currentBest.getProvider() : "";
        boolean currIsFine = "gps".equals(currProv) || "fused".equals(currProv);
        boolean candIsFine = "gps".equals(candProv) || "fused".equals(candProv);

        // Reject very coarse outliers when we already have a decent fix
        if (candAcc > 120f && currAcc < 45f && timeDelta < 90000L) {
            return false;
        }
        // Protect tight GPS/Fused fix from being overwritten by coarse Network fix for 45s
        if (currIsFine && !candIsFine && currAcc <= 25f && candAcc > 35f && timeDelta < 45000L) {
            return false;
        }

        boolean isSignificantlyNewer = timeDelta > 30000L;
        boolean isSignificantlyOlder = timeDelta < -15000L;
        boolean isNewer = timeDelta > 0;

        if (isSignificantlyNewer) return true;
        if (isSignificantlyOlder) return false;

        int accuracyDelta = (int) (candAcc - currAcc);
        boolean isMoreAccurate = accuracyDelta < 0;
        boolean isSignificantlyLessAccurate = accuracyDelta > 25;
        boolean isSameProvider = candProv.equals(currProv);

        if (isMoreAccurate) return true;
        if (isNewer && !isSignificantlyLessAccurate) return true;
        return isNewer && isSameProvider && accuracyDelta <= 40;
    }

    private void startStepSensor() {
        if (stepSensorListener != null) return;
        try {
            if (sensorManager == null) {
                sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
            }
            if (sensorManager == null) return;
            Sensor detector = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_DETECTOR);
            Sensor counter = detector == null ? sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) : null;
            Sensor accel = (detector == null && counter == null)
                    ? sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
                    : null;
            Sensor chosen = detector != null ? detector : (counter != null ? counter : accel);
            if (chosen == null) return;

            stepSensorListener = new SensorEventListener() {
                @Override
                public void onSensorChanged(SensorEvent event) {
                    if (event == null || event.values == null || event.values.length == 0) return;
                    long now = System.currentTimeMillis();
                    int type = event.sensor.getType();
                    if (type == Sensor.TYPE_STEP_DETECTOR) {
                        sessionSteps += 1;
                        recentStepTimestamps.add(now);
                    } else if (type == Sensor.TYPE_STEP_COUNTER) {
                        float total = event.values[0];
                        if (initialStepCounterBase < 0f) {
                            initialStepCounterBase = total;
                            return;
                        }
                        int delta = Math.max(0, Math.round(total - initialStepCounterBase) - sessionSteps);
                        if (delta > 0) {
                            sessionSteps += delta;
                            for (int i = 0; i < Math.min(delta, 5); i++) {
                                recentStepTimestamps.add(now);
                            }
                        }
                    } else if (type == Sensor.TYPE_ACCELEROMETER && event.values.length >= 3) {
                        float mag = (float) Math.sqrt(
                                event.values[0] * event.values[0]
                                        + event.values[1] * event.values[1]
                                        + event.values[2] * event.values[2]
                        );
                        accelFilteredMag = accelFilteredMag * 0.85f + mag * 0.15f;
                        float delta = mag - accelFilteredMag;
                        if (delta > 1.85f && now - lastAccelStepAt >= 350L) {
                            lastAccelStepAt = now;
                            sessionSteps += 1;
                            recentStepTimestamps.add(now);
                        } else {
                            return;
                        }
                    }
                    if (bestCurrentLocation != null && now - lastStepDispatchAt >= 2500L) {
                        lastStepDispatchAt = now;
                        dispatchLocation(bestCurrentLocation, false, !activityInForeground);
                    }
                }

                @Override
                public void onAccuracyChanged(Sensor sensor, int accuracy) {
                }
            };
            sensorManager.registerListener(stepSensorListener, chosen, SensorManager.SENSOR_DELAY_UI);
        } catch (Exception ignored) {
        }
    }

    private void stopStepSensor() {
        if (sensorManager != null && stepSensorListener != null) {
            try {
                sensorManager.unregisterListener(stepSensorListener);
            } catch (Exception ignored) {
            }
        }
        stepSensorListener = null;
    }

    private float angleDiffDeg(float a, float b) {
        float diff = Math.abs(a - b) % 360f;
        return diff > 180f ? 360f - diff : diff;
    }

    private void onRawCompassAzimuth(float rawDeg) {
        float norm = ((rawDeg % 360f) + 360f) % 360f;
        if (compassHeadingDeg < 0f) {
            compassHeadingDeg = norm;
        } else {
            // Shortest-arc circular low-pass smoothing
            float delta = ((norm - compassHeadingDeg + 540f) % 360f) - 180f;
            compassHeadingDeg = ((compassHeadingDeg + delta * 0.25f) % 360f + 360f) % 360f;
        }
        long now = System.currentTimeMillis();
        long minInterval = activityInForeground ? 450L : 2000L;
        if (bestCurrentLocation != null
                && now - lastCompassDispatchAt >= minInterval
                && (lastSentCompassDeg < 0f || angleDiffDeg(compassHeadingDeg, lastSentCompassDeg) >= 10f)) {
            lastCompassDispatchAt = now;
            lastSentCompassDeg = compassHeadingDeg;
            dispatchLocation(bestCurrentLocation, false, !activityInForeground);
        }
    }

    private void startCompassSensor() {
        if (compassSensorListener != null) return;
        try {
            if (sensorManager == null) {
                sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
            }
            if (sensorManager == null) return;
            Sensor rotVec = sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
            Sensor accel = rotVec == null ? sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER) : null;
            Sensor mag = rotVec == null ? sensorManager.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD) : null;
            if (rotVec == null && (accel == null || mag == null)) return;

            compassSensorListener = new SensorEventListener() {
                @Override
                public void onSensorChanged(SensorEvent event) {
                    if (event == null || event.values == null) return;
                    int type = event.sensor.getType();
                    if (type == Sensor.TYPE_ROTATION_VECTOR) {
                        SensorManager.getRotationMatrixFromVector(rotMatrix, event.values);
                        SensorManager.getOrientation(rotMatrix, orientAngles);
                        float deg = (float) Math.toDegrees(orientAngles[0]);
                        onRawCompassAzimuth(deg);
                    } else if (type == Sensor.TYPE_ACCELEROMETER && event.values.length >= 3) {
                        System.arraycopy(event.values, 0, lastAccelVals, 0, 3);
                        hasAccelVals = true;
                        if (hasMagVals && SensorManager.getRotationMatrix(rotMatrix, null, lastAccelVals, lastMagVals)) {
                            SensorManager.getOrientation(rotMatrix, orientAngles);
                            onRawCompassAzimuth((float) Math.toDegrees(orientAngles[0]));
                        }
                    } else if (type == Sensor.TYPE_MAGNETIC_FIELD && event.values.length >= 3) {
                        System.arraycopy(event.values, 0, lastMagVals, 0, 3);
                        hasMagVals = true;
                        if (hasAccelVals && SensorManager.getRotationMatrix(rotMatrix, null, lastAccelVals, lastMagVals)) {
                            SensorManager.getOrientation(rotMatrix, orientAngles);
                            onRawCompassAzimuth((float) Math.toDegrees(orientAngles[0]));
                        }
                    }
                }

                @Override
                public void onAccuracyChanged(Sensor sensor, int accuracy) {
                }
            };

            if (rotVec != null) {
                sensorManager.registerListener(compassSensorListener, rotVec, SensorManager.SENSOR_DELAY_UI);
            } else {
                sensorManager.registerListener(compassSensorListener, accel, SensorManager.SENSOR_DELAY_UI);
                sensorManager.registerListener(compassSensorListener, mag, SensorManager.SENSOR_DELAY_UI);
            }
        } catch (Exception ignored) {
        }
    }

    private void stopCompassSensor() {
        if (sensorManager != null && compassSensorListener != null) {
            try {
                sensorManager.unregisterListener(compassSensorListener);
            } catch (Exception ignored) {
            }
        }
        compassSensorListener = null;
    }

    private String getDeviceName() {
        try {
            String manufacturer = Build.MANUFACTURER != null ? Build.MANUFACTURER.trim() : "";
            String model = Build.MODEL != null ? Build.MODEL.trim() : "";
            if (model.isEmpty()) return manufacturer.isEmpty() ? "Android" : manufacturer;
            if (!manufacturer.isEmpty() && !model.toLowerCase().startsWith(manufacturer.toLowerCase())) {
                String cap = manufacturer.substring(0, 1).toUpperCase() + manufacturer.substring(1);
                return cap + " " + model;
            }
            return model.substring(0, 1).toUpperCase() + model.substring(1);
        } catch (Exception e) {
            return "Android";
        }
    }

    private void attachDeviceAndBattery(JSONObject obj) {
        try {
            obj.put("deviceName", getDeviceName());
            Intent batteryIntent = registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            if (batteryIntent != null) {
                int level = batteryIntent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
                int scale = batteryIntent.getIntExtra(BatteryManager.EXTRA_SCALE, -1);
                if (level >= 0 && scale > 0) {
                    int pct = Math.round((level * 100f) / scale);
                    obj.put("batteryLevel", Math.max(0, Math.min(100, pct)));
                }
                int status = batteryIntent.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
                boolean charging = status == BatteryManager.BATTERY_STATUS_CHARGING
                        || status == BatteryManager.BATTERY_STATUS_FULL;
                obj.put("batteryCharging", charging);
            }
        } catch (Exception ignored) {
        }
    }

    private void dispatchLocation(Location loc, boolean forceHttp) {
        dispatchLocation(loc, forceHttp, false);
    }

    private void dispatchLocation(Location loc, boolean forceHttp, boolean alwaysHttp) {
        if (loc == null) return;
        double cadence = computeStepCadence();
        String motionState = computeMotionState(loc, cadence);
        try {
            JSONObject obj = new JSONObject();
            obj.put("latitude", loc.getLatitude());
            obj.put("longitude", loc.getLongitude());
            if (loc.hasAccuracy()) obj.put("accuracy", loc.getAccuracy());
            float effSpeed = loc.hasSpeed() ? loc.getSpeed() : computedSpeedMps;
            obj.put("speed", Math.max(0f, effSpeed));
            // Prefer live phone compass when stationary/walking; use GPS bearing when moving fast
            if (compassHeadingDeg >= 0f && effSpeed < 3.0f) {
                obj.put("heading", Math.round(compassHeadingDeg * 10f) / 10f);
            } else if (loc.hasBearing()) {
                obj.put("heading", loc.getBearing());
            } else if (computedBearingDeg >= 0f) {
                obj.put("heading", computedBearingDeg);
            } else if (compassHeadingDeg >= 0f) {
                obj.put("heading", Math.round(compassHeadingDeg * 10f) / 10f);
            }
            obj.put("provider", loc.getProvider() != null ? loc.getProvider() : "gps");
            obj.put("steps", sessionSteps);
            obj.put("cadence", Math.round(cadence * 10.0) / 10.0);
            obj.put("motionState", motionState);
            lastDispatchedMotionState = motionState;
            attachDeviceAndBattery(obj);
            obj.put("status", "active");
            obj.put("errorMessage", "");
            obj.put("source", activityInForeground ? "android_native" : "android_background");
            String json = obj.toString();

            ForegroundCallback cb = foregroundCallback;
            if (activityInForeground && cb != null) {
                cb.onServiceLocationJson(json);
                if (!alwaysHttp) return;
            }
            postLocationOverHttp(json, forceHttp);
        } catch (Exception ignored) {
        }
    }

    private void dispatchStatus(String status, String errorMessage) {
        try {
            JSONObject obj = new JSONObject();
            attachDeviceAndBattery(obj);
            obj.put("status", status != null ? status : "unknown");
            obj.put("errorMessage", errorMessage != null ? errorMessage : "");
            obj.put("source", activityInForeground ? "android_native" : "android_background");
            String json = obj.toString();

            ForegroundCallback cb = foregroundCallback;
            if (activityInForeground && cb != null) {
                cb.onServiceLocationJson(json);
                return;
            }
            postLocationOverHttp(json, true);
        } catch (Exception ignored) {
        }
    }

    private boolean isLocalLanUrl(String url) {
        if (url == null) return false;
        try {
            String host = Uri.parse(url).getHost();
            if (host == null) return false;
            return host.equals("localhost")
                    || host.equals("127.0.0.1")
                    || host.startsWith("192.168.")
                    || host.startsWith("10.")
                    || host.startsWith("172.");
        } catch (Exception e) {
            return false;
        }
    }

    private void postLocationOverHttp(final String jsonBody, boolean force) {
        long now = System.currentTimeMillis();
        if (!force && now - lastHttpPostAt < MIN_HTTP_POST_INTERVAL_MS) {
            return;
        }
        lastHttpPostAt = now;

        if (networkExecutor == null || networkExecutor.isShutdown()) return;

        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        final String baseUrl = prefs.getString(KEY_SERVER_URL, "https://study-private-chat.onrender.com");
        final String locationToken = prefs.getString(KEY_LOCATION_TOKEN, "");
        String cookie = null;
        try {
            cookie = CookieManager.getInstance().getCookie(baseUrl);
        } catch (Exception ignored) {
        }
        if (cookie == null || cookie.trim().isEmpty()) {
            cookie = prefs.getString(KEY_AUTH_COOKIE, "");
        }
        final String finalCookie = cookie;
        final boolean hasToken = locationToken != null && !locationToken.trim().isEmpty();
        final boolean hasCookie = finalCookie != null && !finalCookie.trim().isEmpty();
        if (!hasToken && !hasCookie) {
            return;
        }

        networkExecutor.execute(() -> {
            PowerManager.WakeLock wakeLock = null;
            HttpURLConnection conn = null;
            try {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "StudyApp:BgLocUpload");
                    wakeLock.setReferenceCounted(false);
                    wakeLock.acquire(12000L);
                }

                String cleanBase = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
                URL url = new URL(cleanBase + "/api/location/update");
                conn = (HttpURLConnection) url.openConnection();
                if (conn instanceof HttpsURLConnection && isLocalLanUrl(cleanBase)) {
                    configureLocalLanSsl((HttpsURLConnection) conn);
                }
                conn.setRequestMethod("POST");
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(10000);
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                if (hasToken) {
                    conn.setRequestProperty("Authorization", "Bearer " + locationToken.trim());
                }
                if (hasCookie) {
                    conn.setRequestProperty("Cookie", finalCookie);
                }

                byte[] bytes = jsonBody.getBytes(StandardCharsets.UTF_8);
                conn.setFixedLengthStreamingMode(bytes.length);
                try (OutputStream os = conn.getOutputStream()) {
                    os.write(bytes);
                }

                int code = conn.getResponseCode();
                if (code >= 200 && code < 300) {
                    consecutiveAuthErrors = 0;
                } else if (code == 403 || (code == 401 && ++consecutiveAuthErrors >= 3)) {
                    // Admin blocked location or session permanently revoked -> stop background service
                    setBgTrackingEnabled(false);
                    cancelKeepAliveAlarm();
                    if (mainHandler != null) {
                        mainHandler.post(() -> {
                            stopTrackingResources();
                            stopForegroundCompat();
                            stopSelf();
                        });
                    }
                }
            } catch (Exception ignored) {
            } finally {
                if (conn != null) {
                    try {
                        conn.disconnect();
                    } catch (Exception ignored) {
                    }
                }
                if (wakeLock != null && wakeLock.isHeld()) {
                    try {
                        wakeLock.release();
                    } catch (Exception ignored) {
                    }
                }
            }
        });
    }

    @SuppressLint("TrustAllX509TrustManager")
    private void configureLocalLanSsl(HttpsURLConnection conn) {
        try {
            TrustManager[] trustAll = new TrustManager[]{
                    new X509TrustManager() {
                        public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
                        public void checkClientTrusted(X509Certificate[] certs, String authType) {}
                        public void checkServerTrusted(X509Certificate[] certs, String authType) {}
                    }
            };
            SSLContext sc = SSLContext.getInstance("TLS");
            sc.init(null, trustAll, new SecureRandom());
            conn.setSSLSocketFactory(sc.getSocketFactory());
            conn.setHostnameVerifier((HostnameVerifier) (hostname, session) -> true);
        } catch (Exception ignored) {
        }
    }
}
