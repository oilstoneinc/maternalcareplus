package com.maternalcareplus.app;

import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.util.Locale;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Ensure WebView never draws under the phone status bar or navigation bar
        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);
        getWindow().setStatusBarColor(Color.parseColor("#F6F4F3"));
        WindowInsetsControllerCompat insetsController =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (insetsController != null) {
            insetsController.setAppearanceLightStatusBars(true);
            insetsController.setAppearanceLightNavigationBars(true);
        }

        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            contentView.setBackgroundColor(Color.parseColor("#F6F4F3"));
            ViewCompat.setOnApplyWindowInsetsListener(contentView, (v, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
        }

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();

            // Persist Clerk auth and session cookies cleanly inside WebView
            CookieManager cookieManager = CookieManager.getInstance();
            cookieManager.setAcceptCookie(true);
            cookieManager.setAcceptThirdPartyCookies(webView, true);

            // Keep auth flows inside the same WebView rather than spawning an external browser
            WebSettings settings = webView.getSettings();
            settings.setSupportMultipleWindows(false);
            settings.setJavaScriptCanOpenWindowsAutomatically(true);

            this.bridge.setWebViewClient(new BridgeWebViewClient(this.bridge) {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    Uri uri = request != null ? request.getUrl() : null;
                    if (shouldStayInAppWebView(uri)) {
                        return false;
                    }
                    return super.shouldOverrideUrlLoading(view, request);
                }

                @Override
                public boolean shouldOverrideUrlLoading(WebView view, String url) {
                    Uri uri = url != null ? Uri.parse(url) : null;
                    if (shouldStayInAppWebView(uri)) {
                        return false;
                    }
                    return super.shouldOverrideUrlLoading(view, url);
                }
            });
        }
    }

    private static boolean shouldStayInAppWebView(Uri uri) {
        if (uri == null) return false;
        String scheme = uri.getScheme();
        if (scheme == null) return false;
        String lowerScheme = scheme.toLowerCase(Locale.US);
        if (!lowerScheme.equals("http") && !lowerScheme.equals("https")) {
            return false; // Let tel:, mailto:, etc. launch system apps
        }
        String host = uri.getHost();
        if (host == null) return false;
        String h = host.toLowerCase(Locale.US);
        return h.equals("maternalcareplus.vercel.app")
            || h.endsWith(".vercel.app")
            || h.endsWith(".clerk.accounts.dev")
            || h.endsWith(".accounts.dev")
            || h.endsWith(".clerk.com")
            || h.endsWith(".clerk.dev")
            || h.endsWith(".clerk.services")
            || h.contains("clerk.")
            || h.equals("accounts.google.com")
            || h.endsWith(".google.com")
            || h.endsWith(".gstatic.com")
            || h.endsWith(".cloudflare.com")
            || h.endsWith(".hcaptcha.com")
            || h.endsWith(".recaptcha.net")
            || h.equals("localhost")
            || h.equals("10.0.2.2")
            || h.equals("127.0.0.1");
    }
}
