// Runs in CI on a COPY of www/ (dist/www).
//  1. obfuscates inline <script> blocks (strings incl. the encoded Firebase config)
//  2. ENCRYPTS the whole index.html with AES-256-GCM -> dist/native/app.dat
//     (a fresh random key every build; the key is compiled into the app as Vault.java, never stored in the repo)
//  3. replaces dist/www/index.html with an empty dark stub, so the APK's assets/public folder
//     contains only images/video + a stub, no readable code.
// usage: node scripts/protect.js dist/www dist/native
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const wwwDir = process.argv[2] || 'dist/www';
const outDir = process.argv[3] || 'dist/native';
const file = path.join(wwwDir, 'index.html');
let html = fs.readFileSync(file, 'utf8');

// ---- 1. obfuscation (best effort; encryption below still happens if it is unavailable) ----
let JSO = null;
try { JSO = require('javascript-obfuscator'); } catch (e) { console.warn('obfuscator missing - skipping obfuscation step'); }
if (JSO) {
  let n = 0, kept = 0;
  html = html.replace(/<script>([\s\S]*?)<\/script>/g, (m, code) => {
    if (!code.trim()) return m;
    try {
      const out = JSO.obfuscate(code, {
        compact: true, simplify: true,
        stringArray: true, stringArrayThreshold: 0.8, stringArrayEncoding: ['base64'],
        stringArrayRotate: true, stringArrayShuffle: true,
        splitStrings: true, splitStringsChunkLength: 6,
        identifierNamesGenerator: 'hexadecimal',
        renameGlobals: false,       // inline onclick="..." handlers need the global names
        selfDefending: false, debugProtection: false,
        controlFlowFlattening: false, deadCodeInjection: false,
        unicodeEscapeSequence: false, target: 'browser'
      }).getObfuscatedCode();
      new Function(out);            // syntax check only
      n++;
      return '<script>' + out + '</script>';
    } catch (e) { kept++; console.warn('block kept as-is:', e.message.slice(0, 120)); return m; }
  });
  console.log(`protect: obfuscated ${n} script block(s), kept ${kept} unchanged`);
}

// ---- 2. AES-256-GCM encryption ----
const key = crypto.randomBytes(32);
const iv = crypto.randomBytes(12);
const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
const enc = Buffer.concat([cipher.update(html, 'utf8'), cipher.final()]);
const tag = cipher.getAuthTag();
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'app.dat'), Buffer.concat([iv, enc, tag])); // iv | ciphertext | tag(16)

// key is split in two random-looking arrays (key = A xor B) and compiled into Vault.java
const mask = crypto.randomBytes(32);
const A = [...key].map((b, i) => b ^ mask[i]);
const B = [...mask];
const arr = a => a.map(x => (x > 127 ? x - 256 : x)).join(',');
const java = `package com.earnpro.mkmodz;

import android.content.Context;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/** Generated at build time. Decrypts assets/app.dat in memory only. */
final class Vault {
    private static final byte[] A = {${arr(A)}};
    private static final byte[] B = {${arr(B)}};

    private Vault() {}

    static String open(Context ctx) throws Exception {
        InputStream in = ctx.getAssets().open("app.dat");
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int r;
        while ((r = in.read(buf)) > 0) bo.write(buf, 0, r);
        in.close();
        return decrypt(bo.toByteArray());
    }

    static String decrypt(byte[] all) throws Exception {
        byte[] k = new byte[32];
        for (int i = 0; i < 32; i++) k[i] = (byte) (A[i] ^ B[i]);
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE, new SecretKeySpec(k, "AES"), new GCMParameterSpec(128, all, 0, 12));
        byte[] plain = c.doFinal(all, 12, all.length - 12);
        return new String(plain, StandardCharsets.UTF_8);
    }
}
`;
fs.writeFileSync(path.join(outDir, 'Vault.java'), java);

// ---- 3. stub page: nothing readable is left in assets/public ----
fs.writeFileSync(file, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>EARN PRO</title><style>html,body{margin:0;height:100%;background:#0a0a0f}</style></head><body></body></html>');
console.log('protect: index.html encrypted -> ' + path.join(outDir, 'app.dat'));
