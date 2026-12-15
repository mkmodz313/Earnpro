package com.earnpro.mkmodz;

import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

/**
 * The app's HTML/JS is not shipped as a readable file. assets/app.dat is AES-256-GCM encrypted;
 * it is decrypted in memory here and handed to the WebView with the same origin (https://localhost),
 * so relative image paths, localStorage and Firebase keep working as before.
 */
public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            final String html = Vault.open(this);
            final WebView wv = getBridge().getWebView();
            wv.post(new Runnable() {
                @Override
                public void run() {
                    wv.loadDataWithBaseURL("https://localhost/", html, "text/html", "UTF-8", "https://localhost/");
                }
            });
        } catch (Throwable t) {
            // leave the stub page; nothing readable is exposed on failure
        }
    }
}
