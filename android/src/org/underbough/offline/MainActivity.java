package org.underbough.offline;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Pattern;

/** Serve the bundled game on a stable, local WebView origin for saved progress. */
public final class MainActivity extends Activity {
    private static final String START = "https://underbough.invalid/";
    private static final Pattern MEDIA = Pattern.compile(Pattern.quote(START) + "media/[0-9a-f]{32}\\.(?:webp|jpg|mp3)");
    private static final int FOREST = Color.rgb(16, 31, 27);
    private FrameLayout stage;
    private WebView game;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        stage = new FrameLayout(this);
        stage.setBackgroundColor(FOREST);
        setContentView(stage);
        setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            stage.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets edges = insets.getInsets(
                        WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(edges.left, edges.top, edges.right, edges.bottom);
                return insets;
            });
        }
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        immersive();
        openGame();
    }

    private void openGame() {
        stage.removeAllViews();
        try {
            game = new WebView(this);
        } catch (RuntimeException unavailable) {
            showRecovery("Please enable or update Android System WebView to play Underbough.");
            return;
        }
        game.setBackgroundColor(FOREST);
        game.setHorizontalScrollBarEnabled(false);
        game.setVerticalScrollBarEnabled(false);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        game.setKeepScreenOn(true);
        // Keep the 3D surface and the game's own responsive layout at device scale.
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportZoom(false);
        settings.setTextZoom(100);
        settings.setUseWideViewPort(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setMediaPlaybackRequiresUserGesture(false);
        if (Build.VERSION.SDK_INT >= 33) settings.setAlgorithmicDarkeningAllowed(false);
        game.setWebViewClient(new GameClient());
        stage.addView(game, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        game.requestFocus();
        game.loadUrl(START);
    }

    private final class GameClient extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            String url = request.getUrl().toString();
            if (request.isForMainFrame() && START.equals(url)
                    && "GET".equals(request.getMethod())) {
                try {
                    Map<String, String> headers = new HashMap<>();
                    headers.put("Cache-Control", "no-store");
                    headers.put("X-Content-Type-Options", "nosniff");
                    headers.put("Content-Security-Policy", "default-src 'none'; "
                            + "script-src 'unsafe-inline' 'wasm-unsafe-eval' 'unsafe-eval' blob:; "
                            + "style-src 'unsafe-inline'; img-src data: blob: " + START + "media/; font-src data:; "
                            + "media-src data: blob:; worker-src blob:; "
                            + "connect-src data: blob: " + START + "media/; "
                            + "base-uri 'none'; form-action 'none'");
                    return new WebResourceResponse("text/html", "UTF-8", 200, "OK", headers,
                            getAssets().open("underbough.bin", AssetManager.ACCESS_STREAMING));
                } catch (IOException missing) {
                    view.post(() -> {
                        if (game == view) showRecovery("The game data could not be opened. Please reinstall Underbough.");
                    });
                }
            }
            if (!request.isForMainFrame() && "GET".equals(request.getMethod()) && MEDIA.matcher(url).matches()) {
                String mime = url.endsWith(".mp3") ? "audio/mpeg"
                        : url.endsWith(".jpg") ? "image/jpeg" : "image/webp";
                try {
                    return new WebResourceResponse(mime, null, 200, "OK",
                            Collections.singletonMap("X-Content-Type-Options", "nosniff"),
                            getAssets().open(url.substring(START.length()), AssetManager.ACCESS_STREAMING));
                } catch (IOException missing) {
                    return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                            Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
                }
            }
            // Never proxy multiplayer requests or fetch a replacement game.
            return new WebResourceResponse("text/plain", "UTF-8", 403, "Blocked",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (START.equals(request.getUrl().toString())) return false;
            Uri url = request.getUrl();
            if (request.isForMainFrame() && request.hasGesture() && "https".equals(url.getScheme())
                    && isCredit(url.getEncodedAuthority())) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE));
                } catch (ActivityNotFoundException noBrowser) {
                    Toast.makeText(MainActivity.this, "A browser is needed to open this credit.", Toast.LENGTH_SHORT).show();
                }
            }
            return true;
        }

        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            if (view == game) showRecovery("The game stopped. Close any unused apps, then try again.");
            return true;
        }
    }

    private static boolean isCredit(String host) {
        return "creativecommons.org".equals(host) || "elevenlabs.io".equals(host)
            || "fal.ai".equals(host) || "github.com".equals(host) || "opengameart.org".equals(host)
            || "www.meshy.ai".equals(host) || "www.mureka.ai".equals(host);
    }

    // Mirror Escape in Freecam and rides. Closing a sheet must also fire the
    // normal dialog close handlers (preview cleanup, sound, multiplayer, etc.).
    private static final String BACK =
        "(function(){"
        + "var d=document.querySelectorAll('dialog[open]');"
        + "if(d.length){d[d.length-1].close();return true;}"
        + "var f=document.getElementById('freecam'),s=document.getElementById('shell');"
        + "var m=s&&s.dataset.view;"
        + "if((f&&!f.hidden)||m==='playing'||m==='paused'){"
        + "window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}));return true;}"
        + "if(m==='finished'){document.getElementById('return-menu').click();return true;}"
        + "return false;})()";

    @Override public void onBackPressed() { back(); }

    private void back() {
        WebView view = game;
        if (view == null) { finish(); return; }
        view.evaluateJavascript(BACK, result -> {
            if (game == view && !"true".equals(result)) moveTaskToBack(true);
        });
    }

    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) immersive();
    }

    @Override protected void onPause() {
        if (game != null) {
            game.evaluateJavascript("window.dispatchEvent(new Event('blur'));", null);
            game.onPause();
        }
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (game != null) game.onResume();
        immersive();
    }

    private void showRecovery(String message) {
        releaseGame();
        LinearLayout panel = new LinearLayout(this);
        panel.setGravity(Gravity.CENTER);
        panel.setOrientation(LinearLayout.VERTICAL);
        int space = Math.round(getResources().getDisplayMetrics().density * 24);
        panel.setPadding(space, space, space, space);
        TextView text = new TextView(this);
        text.setText(message);
        text.setTextSize(18);
        text.setTextColor(Color.WHITE);
        text.setGravity(Gravity.CENTER);
        text.setPadding(0, 0, 0, space);
        panel.addView(text);
        Button retry = new Button(this);
        retry.setText("Try again");
        retry.setOnClickListener(v -> openGame());
        panel.addView(retry);
        stage.addView(panel, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
    }

    private void releaseGame() {
        if (game != null) {
            WebView view = game;
            game = null;
            stage.removeView(view);
            view.destroy();
        }
    }

    @Override protected void onDestroy() {
        releaseGame();
        super.onDestroy();
    }
}
