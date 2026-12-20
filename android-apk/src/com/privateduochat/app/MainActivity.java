package com.privateduochat.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.SslErrorHandler;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import java.util.ArrayList;
import java.util.List;

import org.json.JSONObject;

public class MainActivity extends Activity {
    private static final String PREFS_NAME = "duo_chat_prefs";
    private static final String KEY_SERVER_URL = "server_url";
    private static final String KEY_MIGRATED_RENDER = "migrated_render_v1";
    private static final String KEY_ACTIVE_PRESET = "active_launcher_preset";
    private static final String DEFAULT_SERVER_URL = "https://study-private-chat.onrender.com";
    private static final int FILE_CHOOSER_REQ = 1001;
    private static final int PERMISSION_REQ = 1002;
    private static final int BG_LOCATION_REQ = 1003;

    private boolean allowCamera = true;
    private boolean allowMicrophone = true;
    private boolean allowLocation = true;
    private boolean allowPhoneCalls = true;
    private boolean allowNotifications = true;
    private boolean bgLocationPromptedThisSession = false;
    private boolean batteryOptPromptedThisSession = false;
    private boolean isActivityResumed = false;

    private WebView webView;
    private final BackgroundLocationService.ForegroundCallback serviceLocationCallback = json -> {
        if (webView == null || json == null) return;
        runOnUiThread(() -> {
            try {
                if (webView != null) {
                    webView.evaluateJavascript(
                            "if(window.onNativeLocationUpdate){window.onNativeLocationUpdate(" + json + ");}",
                            null
                    );
                }
            } catch (Exception ignored) {
            }
        });
    };
    private LinearLayout loadingOverlay;
    private LinearLayout errorOverlay;
    private TextView errorUrlText;
    private ValueCallback<Uri[]> filePathCallback;
    private PermissionRequest pendingWebPermission;
    private GeolocationPermissions.Callback pendingGeoCallback;
    private String pendingGeoOrigin;

    private LocationManager locationManager;
    private LocationListener locationListener;
    private Location bestCurrentLocation;
    private boolean nativeLocationRequested = false;
    private boolean nativeLocationActive = false;

    private SensorManager sensorManager;
    private SensorEventListener stepSensorListener;
    private int sessionSteps = 0;
    private float initialStepCounterBase = -1f;
    private final List<Long> recentStepTimestamps = new ArrayList<>();
    private long lastStepDispatchAt = 0L;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#0b0f19"));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#0b0f19"));
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setGeolocationEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);

        CookieManager.getInstance().setAcceptCookie(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);
        }

        webView.addJavascriptInterface(new AndroidBridge(), "AndroidApp");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (request != null && request.isForMainFrame() && request.getUrl() != null) {
                    String urlStr = request.getUrl().toString();
                    if (urlStr.startsWith("https://www.google.com/maps")
                            || urlStr.startsWith("https://maps.google.com")
                            || (urlStr.startsWith("https://www.openstreetmap.org/") && !urlStr.contains("/export/embed.html"))) {
                        try {
                            startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl()));
                            return true;
                        } catch (Exception ignored) {
                        }
                    }
                }
                return false;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (loadingOverlay != null) {
                    loadingOverlay.setVisibility(View.GONE);
                }
                if (errorOverlay != null) {
                    errorOverlay.setVisibility(View.GONE);
                }
            }

            @Override
            public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
                String url = error != null ? error.getUrl() : "";
                if (isLocalLanUrl(url)) {
                    handler.proceed();
                } else {
                    handler.cancel();
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request != null && request.isForMainFrame()) {
                    showErrorOverlay();
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                super.onProgressChanged(view, newProgress);
                if (newProgress >= 85 && loadingOverlay != null) {
                    loadingOverlay.setVisibility(View.GONE);
                }
            }

            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    List<String> granted = new ArrayList<>();
                    for (String res : request.getResources()) {
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res) && allowCamera) {
                            granted.add(res);
                        } else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res) && allowMicrophone) {
                            granted.add(res);
                        } else if (!PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)
                                && !PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) {
                            granted.add(res);
                        }
                    }
                    if (granted.isEmpty()) {
                        request.deny();
                        return;
                    }
                    if (hasMediaPermissions()) {
                        request.grant(granted.toArray(new String[0]));
                    } else {
                        pendingWebPermission = request;
                        requestAllAppPermissions();
                    }
                });
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                runOnUiThread(() -> {
                    if (!allowLocation) {
                        callback.invoke(origin, false, false);
                        return;
                    }
                    if (hasLocationPermissions()) {
                        callback.invoke(origin, true, false);
                    } else {
                        pendingGeoOrigin = origin;
                        pendingGeoCallback = callback;
                        requestAllAppPermissions();
                    }
                });
            }

            @Override
            public boolean onShowFileChooser(
                    WebView view,
                    ValueCallback<Uri[]> filePathCb,
                    FileChooserParams fileChooserParams
            ) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = filePathCb;
                try {
                    Intent intent = fileChooserParams.createIntent();
                    startActivityForResult(intent, FILE_CHOOSER_REQ);
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    Toast.makeText(MainActivity.this, "Cannot open file picker", Toast.LENGTH_SHORT).show();
                    return false;
                }
            }
        });

        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(
                    String url,
                    String userAgent,
                    String contentDisposition,
                    String mimeType,
                    long contentLength
            ) {
                try {
                    DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                    String cookies = CookieManager.getInstance().getCookie(url);
                    if (cookies != null) {
                        req.addRequestHeader("Cookie", cookies);
                    }
                    req.addRequestHeader("User-Agent", userAgent);
                    String fileName = URLUtil.guessFileName(url, contentDisposition, mimeType);
                    req.setTitle(fileName);
                    req.setDescription("Downloading from Study...");
                    req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);
                    DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                    if (dm != null) {
                        dm.enqueue(req);
                        Toast.makeText(MainActivity.this, "Downloading " + fileName, Toast.LENGTH_SHORT).show();
                    }
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Download failed: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            }
        });

        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        ));

        // Loading overlay while connecting / waking Render server
        loadingOverlay = new LinearLayout(this);
        loadingOverlay.setOrientation(LinearLayout.VERTICAL);
        loadingOverlay.setGravity(Gravity.CENTER);
        loadingOverlay.setBackgroundColor(Color.parseColor("#0b0f19"));
        loadingOverlay.setPadding(64, 64, 64, 64);

        ProgressBar spinner = new ProgressBar(this);
        loadingOverlay.addView(spinner);

        TextView loadingText = new TextView(this);
        loadingText.setText("Loading Study...");
        loadingText.setTextColor(Color.parseColor("#e2e8f0"));
        loadingText.setTextSize(16f);
        loadingText.setGravity(Gravity.CENTER);
        loadingText.setPadding(0, 24, 0, 0);
        loadingOverlay.addView(loadingText);

        root.addView(loadingOverlay, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        ));

        // Offline / Server URL configuration overlay (shown only if server cannot be reached)
        errorOverlay = new LinearLayout(this);
        errorOverlay.setOrientation(LinearLayout.VERTICAL);
        errorOverlay.setGravity(Gravity.CENTER);
        errorOverlay.setBackgroundColor(Color.parseColor("#0b0f19"));
        errorOverlay.setPadding(64, 64, 64, 64);
        errorOverlay.setVisibility(View.GONE);

        TextView title = new TextView(this);
        title.setText("Cannot Reach Server");
        title.setTextColor(Color.WHITE);
        title.setTextSize(22f);
        title.setGravity(Gravity.CENTER);
        errorOverlay.addView(title);

        errorUrlText = new TextView(this);
        errorUrlText.setTextColor(Color.parseColor("#94a3b8"));
        errorUrlText.setTextSize(14f);
        errorUrlText.setGravity(Gravity.CENTER);
        errorUrlText.setPadding(0, 16, 0, 32);
        errorOverlay.addView(errorUrlText);

        Button retryBtn = new Button(this);
        retryBtn.setText("Retry Connection");
        retryBtn.setOnClickListener(v -> loadCurrentServer());
        errorOverlay.addView(retryBtn);

        Button changeUrlBtn = new Button(this);
        changeUrlBtn.setText("Change Server URL");
        changeUrlBtn.setOnClickListener(v -> showServerUrlDialog());
        errorOverlay.addView(changeUrlBtn);

        root.addView(errorOverlay, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        ));

        setContentView(root);
        requestAllAppPermissions();
        autoStartBackgroundLocationIfSaved();
        loadCurrentServer();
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

    private String getServerUrl() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        if (!prefs.getBoolean(KEY_MIGRATED_RENDER, false)) {
            prefs.edit()
                    .putString(KEY_SERVER_URL, DEFAULT_SERVER_URL)
                    .putBoolean(KEY_MIGRATED_RENDER, true)
                    .apply();
            return DEFAULT_SERVER_URL;
        }
        return prefs.getString(KEY_SERVER_URL, DEFAULT_SERVER_URL);
    }

    private void saveServerUrl(String url) {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        prefs.edit().putString(KEY_SERVER_URL, url).putBoolean(KEY_MIGRATED_RENDER, true).apply();
    }

    private void loadCurrentServer() {
        if (errorOverlay != null) {
            errorOverlay.setVisibility(View.GONE);
        }
        if (loadingOverlay != null) {
            loadingOverlay.setVisibility(View.VISIBLE);
        }
        webView.loadUrl(getServerUrl());
    }

    private void showErrorOverlay() {
        runOnUiThread(() -> {
            if (loadingOverlay != null) {
                loadingOverlay.setVisibility(View.GONE);
            }
            errorUrlText.setText("Server: " + getServerUrl() + "\nCheck your internet connection and tap Retry.");
            errorOverlay.setVisibility(View.VISIBLE);
        });
    }

    private void showServerUrlDialog() {
        final EditText input = new EditText(this);
        input.setText(getServerUrl());
        input.setSingleLine(true);

        new AlertDialog.Builder(this)
                .setTitle("Server URL")
                .setMessage("Enter your local Wi-Fi or hosted HTTPS URL (e.g. https://192.168.1.95:3443 or https://your-app.onrender.com)")
                .setView(input)
                .setPositiveButton("Save & Connect", (dialog, which) -> {
                    String next = input.getText().toString().trim();
                    if (!next.startsWith("http://") && !next.startsWith("https://")) {
                        next = "https://" + next;
                    }
                    saveServerUrl(next);
                    loadCurrentServer();
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private boolean hasMediaPermissions() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        return checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                && checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean hasLocationPermissions() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private void requestAllAppPermissions() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return;
        List<String> missing = new ArrayList<>();
        if (allowCamera && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            missing.add(Manifest.permission.CAMERA);
        }
        if (allowMicrophone && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            missing.add(Manifest.permission.RECORD_AUDIO);
        }
        if (allowLocation) {
            if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                missing.add(Manifest.permission.ACCESS_FINE_LOCATION);
            }
            if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                missing.add(Manifest.permission.ACCESS_COARSE_LOCATION);
            }
            if (Build.VERSION.SDK_INT >= 29
                    && checkSelfPermission("android.permission.ACTIVITY_RECOGNITION") != PackageManager.PERMISSION_GRANTED) {
                missing.add("android.permission.ACTIVITY_RECOGNITION");
            }
        }
        if (allowPhoneCalls) {
            if (checkSelfPermission(Manifest.permission.READ_PHONE_STATE) != PackageManager.PERMISSION_GRANTED) {
                missing.add(Manifest.permission.READ_PHONE_STATE);
            }
            if (checkSelfPermission(Manifest.permission.CALL_PHONE) != PackageManager.PERMISSION_GRANTED) {
                missing.add(Manifest.permission.CALL_PHONE);
            }
            if (checkSelfPermission(Manifest.permission.READ_CALL_LOG) != PackageManager.PERMISSION_GRANTED) {
                missing.add(Manifest.permission.READ_CALL_LOG);
            }
        }
        if (allowNotifications && Build.VERSION.SDK_INT >= 33) {
            if (checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                missing.add("android.permission.POST_NOTIFICATIONS");
            }
        }
        if (!missing.isEmpty()) {
            requestPermissions(missing.toArray(new String[0]), PERMISSION_REQ);
        }
    }

    private void switchLauncherPreset(String preset) {
        if (preset == null) return;
        String clean = preset.trim().toLowerCase();
        String targetAlias;
        switch (clean) {
            case "notes":
                targetAlias = ".AliasNotes";
                break;
            case "calculator":
                targetAlias = ".AliasCalculator";
                break;
            case "calendar":
                targetAlias = ".AliasCalendar";
                break;
            case "study":
            default:
                clean = "study";
                targetAlias = ".AliasStudy";
                break;
        }

        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        String current = prefs.getString(KEY_ACTIVE_PRESET, "study");
        if (clean.equals(current)) return;

        String[] allAliases = new String[]{".AliasStudy", ".AliasNotes", ".AliasCalculator", ".AliasCalendar"};
        PackageManager pm = getPackageManager();
        String pkg = getPackageName();

        // Enable target first so Android always has at least one active launcher icon
        pm.setComponentEnabledSetting(
                new ComponentName(pkg, pkg + targetAlias),
                PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                PackageManager.DONT_KILL_APP
        );
        for (String alias : allAliases) {
            if (!alias.equals(targetAlias)) {
                pm.setComponentEnabledSetting(
                        new ComponentName(pkg, pkg + alias),
                        PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                        PackageManager.DONT_KILL_APP
                );
            }
        }
        prefs.edit().putString(KEY_ACTIVE_PRESET, clean).apply();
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

    private String computeMotionState(Location loc, double cadence) {
        float speed = (loc != null && loc.hasSpeed()) ? loc.getSpeed() : 0f;
        long now = System.currentTimeMillis();
        boolean steppedRecently = !recentStepTimestamps.isEmpty()
                && (now - recentStepTimestamps.get(recentStepTimestamps.size() - 1) <= 6000L);
        if (speed >= 5.5f) return "driving";
        if (speed >= 2.5f || cadence >= 135.0) return "running";
        if (steppedRecently || speed >= 0.55f || cadence >= 25.0) return "walking";
        return "stationary";
    }

    private boolean isBetterLocation(Location candidate, Location currentBest) {
        if (candidate == null) return false;
        if (currentBest == null) return true;

        long timeDelta = candidate.getTime() - currentBest.getTime();
        boolean isSignificantlyNewer = timeDelta > 15000L;
        boolean isSignificantlyOlder = timeDelta < -15000L;
        boolean isNewer = timeDelta > 0;

        if (isSignificantlyNewer) return true;
        if (isSignificantlyOlder) return false;

        int accuracyDelta = (int) (candidate.getAccuracy() - currentBest.getAccuracy());
        boolean isMoreAccurate = accuracyDelta < 0;
        boolean isSignificantlyLessAccurate = accuracyDelta > 35;

        String candProv = candidate.getProvider() != null ? candidate.getProvider() : "";
        String currProv = currentBest.getProvider() != null ? currentBest.getProvider() : "";
        boolean isSameProvider = candProv.equals(currProv);

        // Prefer GPS over coarse Network jumps when GPS fix is recent (<12s)
        if ("gps".equals(currProv) && !"gps".equals(candProv) && Math.abs(timeDelta) < 12000L && accuracyDelta > 10) {
            return false;
        }

        if (isMoreAccurate) return true;
        if (isNewer && !isSignificantlyLessAccurate) return true;
        return isNewer && isSameProvider && accuracyDelta <= 60;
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
            Sensor chosen = detector != null ? detector : counter;
            if (chosen == null) return;

            stepSensorListener = new SensorEventListener() {
                @Override
                public void onSensorChanged(SensorEvent event) {
                    if (event == null || event.values == null || event.values.length == 0) return;
                    long now = System.currentTimeMillis();
                    if (event.sensor.getType() == Sensor.TYPE_STEP_DETECTOR) {
                        sessionSteps += 1;
                        recentStepTimestamps.add(now);
                    } else if (event.sensor.getType() == Sensor.TYPE_STEP_COUNTER) {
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
                    }
                    // Push live footstep update every 2 seconds even while walking indoors
                    if (bestCurrentLocation != null && now - lastStepDispatchAt >= 2000L) {
                        lastStepDispatchAt = now;
                        dispatchNativeLocation(bestCurrentLocation);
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

    private void dispatchNativeLocation(Location loc) {
        if (loc == null || webView == null) return;
        double cadence = computeStepCadence();
        String motionState = computeMotionState(loc, cadence);
        runOnUiThread(() -> {
            try {
                JSONObject obj = new JSONObject();
                obj.put("latitude", loc.getLatitude());
                obj.put("longitude", loc.getLongitude());
                if (loc.hasAccuracy()) obj.put("accuracy", loc.getAccuracy());
                if (loc.hasSpeed()) obj.put("speed", loc.getSpeed());
                if (loc.hasBearing()) obj.put("heading", loc.getBearing());
                obj.put("provider", loc.getProvider() != null ? loc.getProvider() : "gps");
                obj.put("steps", sessionSteps);
                obj.put("cadence", Math.round(cadence * 10.0) / 10.0);
                obj.put("motionState", motionState);
                obj.put("status", "active");
                obj.put("errorMessage", "");
                obj.put("source", "android_native");
                webView.evaluateJavascript(
                        "if(window.onNativeLocationUpdate){window.onNativeLocationUpdate(" + obj.toString() + ");}",
                        null
                );
            } catch (Exception ignored) {
            }
        });
    }

    private void dispatchNativeLocationStatus(String status, String errorMessage) {
        if (webView == null) return;
        runOnUiThread(() -> {
            try {
                JSONObject obj = new JSONObject();
                obj.put("status", status != null ? status : "unknown");
                obj.put("errorMessage", errorMessage != null ? errorMessage : "");
                obj.put("source", "android_native");
                webView.evaluateJavascript(
                        "if(window.onNativeLocationUpdate){window.onNativeLocationUpdate(" + obj.toString() + ");}",
                        null
                );
            } catch (Exception ignored) {
            }
        });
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

    private void persistAuthCookie() {
        try {
            String url = getServerUrl();
            CookieManager cm = CookieManager.getInstance();
            cm.flush();
            String cookie = cm.getCookie(url);
            if (cookie != null && !cookie.trim().isEmpty()) {
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                prefs.edit().putString(BackgroundLocationService.KEY_AUTH_COOKIE, cookie).apply();
            }
        } catch (Exception ignored) {
        }
    }

    private void clearPersistedAuthCookie() {
        try {
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
            prefs.edit()
                    .remove(BackgroundLocationService.KEY_AUTH_COOKIE)
                    .remove(BackgroundLocationService.KEY_LOCATION_TOKEN)
                    .putBoolean(BackgroundLocationService.KEY_BG_ENABLED, false)
                    .apply();
        } catch (Exception ignored) {
        }
    }

    private void autoStartBackgroundLocationIfSaved() {
        try {
            if (!allowLocation || !hasLocationPermissions()) return;
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
            String savedTok = prefs.getString(BackgroundLocationService.KEY_LOCATION_TOKEN, "");
            boolean bgEnabled = prefs.getBoolean(BackgroundLocationService.KEY_BG_ENABLED, false);
            if ((savedTok != null && !savedTok.trim().isEmpty()) || bgEnabled) {
                nativeLocationRequested = true;
                persistAuthCookie();
                BackgroundLocationService.setForegroundState(isActivityResumed, isActivityResumed ? serviceLocationCallback : null);
                startBackgroundLocationService(BackgroundLocationService.ACTION_START);
                nativeLocationActive = true;
            }
        } catch (Exception ignored) {
        }
    }

    private void requestIgnoreBatteryOptimizationsIfNeeded() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M || !isActivityResumed) return;
        if (batteryOptPromptedThisSession) return;
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null && !pm.isIgnoringBatteryOptimizations(getPackageName())) {
                batteryOptPromptedThisSession = true;
                Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                intent.setData(Uri.parse("package:" + getPackageName()));
                startActivity(intent);
            }
        } catch (Exception ignored) {
        }
    }

    private void requestBackgroundLocationIfNeeded() {
        if (Build.VERSION.SDK_INT < 29 || !allowLocation || !hasLocationPermissions()) return;
        if (bgLocationPromptedThisSession) return;
        if (checkSelfPermission("android.permission.ACCESS_BACKGROUND_LOCATION") != PackageManager.PERMISSION_GRANTED) {
            bgLocationPromptedThisSession = true;
            try {
                requestPermissions(new String[]{"android.permission.ACCESS_BACKGROUND_LOCATION"}, BG_LOCATION_REQ);
            } catch (Exception ignored) {
            }
        }
    }

    private void startBackgroundLocationService(String action) {
        try {
            Intent svc = new Intent(this, BackgroundLocationService.class);
            svc.setAction(action);
            if (BackgroundLocationService.ACTION_STOP.equals(action)) {
                startService(svc);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(svc);
            } else {
                startService(svc);
            }
        } catch (Exception ignored) {
        }
    }

    @SuppressLint("MissingPermission")
    private void startNativeLocationUpdates() {
        nativeLocationRequested = true;
        if (!allowLocation) {
            stopNativeLocationUpdates(false);
            dispatchNativeLocationStatus("blocked", "Location permission is blocked by admin");
            return;
        }
        if (!hasLocationPermissions()) {
            dispatchNativeLocationStatus("denied", "Location permission not granted on Android device");
            requestAllAppPermissions();
            return;
        }
        persistAuthCookie();
        if (isActivityResumed) {
            BackgroundLocationService.setForegroundState(true, serviceLocationCallback);
            startBackgroundLocationService(BackgroundLocationService.ACTION_START);
        }
        nativeLocationActive = true;
        if (isActivityResumed) {
            requestBackgroundLocationIfNeeded();
            requestIgnoreBatteryOptimizationsIfNeeded();
        }
    }

    private void stopNativeLocationUpdates(boolean clearRequested) {
        if (clearRequested) {
            nativeLocationRequested = false;
            clearPersistedAuthCookie();
        }
        stopStepSensor();
        if (locationManager != null && locationListener != null) {
            try {
                locationManager.removeUpdates(locationListener);
            } catch (Exception ignored) {
            }
        }
        locationListener = null;
        nativeLocationActive = false;
        startBackgroundLocationService(BackgroundLocationService.ACTION_STOP);
    }

    @SuppressLint("MissingPermission")
    private void requestSingleNativeLocation() {
        if (!allowLocation) {
            dispatchNativeLocationStatus("blocked", "Location permission is blocked by admin");
            return;
        }
        if (!hasLocationPermissions()) {
            dispatchNativeLocationStatus("denied", "Location permission not granted on Android device");
            requestAllAppPermissions();
            return;
        }
        persistAuthCookie();
        if (isActivityResumed) {
            BackgroundLocationService.setForegroundState(true, serviceLocationCallback);
            startBackgroundLocationService(BackgroundLocationService.ACTION_PING);
        }
    }

    private class AndroidBridge {
        @JavascriptInterface
        public void syncConfig(final String jsonStr) {
            if (jsonStr == null || jsonStr.isEmpty()) return;
            runOnUiThread(() -> {
                try {
                    JSONObject obj = new JSONObject(jsonStr);
                    if (obj.has("appIconPreset")) {
                        switchLauncherPreset(obj.optString("appIconPreset", "study"));
                    }
                    JSONObject perms = obj.optJSONObject("permissions");
                    if (perms != null) {
                        allowCamera = perms.optBoolean("camera", true);
                        allowMicrophone = perms.optBoolean("microphone", true);
                        allowLocation = perms.optBoolean("location", true);
                        allowPhoneCalls = perms.optBoolean("phoneCalls", true);
                        allowNotifications = perms.optBoolean("notifications", true);
                        if (!allowLocation) {
                            stopNativeLocationUpdates(false);
                        } else if (nativeLocationRequested) {
                            startNativeLocationUpdates();
                        }
                        requestAllAppPermissions();
                    }
                } catch (Exception ignored) {
                }
            });
        }

        @JavascriptInterface
        public void setLocationToken(final String token) {
            if (token == null || token.trim().isEmpty()) return;
            try {
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                prefs.edit().putString(BackgroundLocationService.KEY_LOCATION_TOKEN, token.trim()).apply();
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void startLocationUpdates() {
            runOnUiThread(MainActivity.this::startNativeLocationUpdates);
        }

        @JavascriptInterface
        public void stopLocationUpdates() {
            runOnUiThread(() -> stopNativeLocationUpdates(true));
        }

        @JavascriptInterface
        public void requestSingleLocation() {
            runOnUiThread(MainActivity.this::requestSingleNativeLocation);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == PERMISSION_REQ) {
            if (pendingWebPermission != null) {
                try {
                    pendingWebPermission.grant(pendingWebPermission.getResources());
                } catch (Exception ignored) {
                }
                pendingWebPermission = null;
            }
            if (pendingGeoCallback != null) {
                try {
                    pendingGeoCallback.invoke(pendingGeoOrigin, hasLocationPermissions(), false);
                } catch (Exception ignored) {
                }
                pendingGeoCallback = null;
                pendingGeoOrigin = null;
            }
            if (nativeLocationRequested && allowLocation && hasLocationPermissions()) {
                startNativeLocationUpdates();
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQ && filePathCallback != null) {
            Uri[] results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        isActivityResumed = true;
        BackgroundLocationService.setForegroundState(true, serviceLocationCallback);
        persistAuthCookie();
        if (webView != null) {
            webView.clearCache(false);
            webView.evaluateJavascript("if(window.AppUpdater){window.AppUpdater.checkNow();}", null);
        }
        if (nativeLocationRequested && allowLocation && hasLocationPermissions()) {
            startNativeLocationUpdates();
        } else {
            autoStartBackgroundLocationIfSaved();
        }
    }

    @Override
    protected void onPause() {
        isActivityResumed = false;
        persistAuthCookie();
        BackgroundLocationService.setForegroundState(false, null);
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        isActivityResumed = false;
        persistAuthCookie();
        BackgroundLocationService.setForegroundState(false, null);
        // Keep BackgroundLocationService running if user is logged in and location is allowed
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
