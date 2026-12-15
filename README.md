# EARN PRO — APK بنانے کا طریقہ

1. GitHub پر نئی repository بنائیں (Private بہتر ہے) اور اس فولڈر کی ساری فائلیں upload کریں
   (`.github` فولڈر سمیت — hidden فولڈر ہے، اسے ضرور شامل کریں).
2. `main` branch پر push ہوتے ہی build خود شروع ہو جاتی ہے۔ یا **Actions → Build EARN PRO APK → Run workflow**۔
3. 5–10 منٹ بعد **Releases** (یا Actions → آخری run → Artifacts) سے `EARN-PRO.apk` download کریں۔

## مستقل signing key (اختیاری مگر بہتر)
بغیر key کے ہر build نئی key سے sign ہوتی ہے، تو پرانی app کے اوپر update install نہیں ہو گی۔
ایک بار keystore بنا کر repository **Settings → Secrets → Actions** میں رکھیں:
`KEYSTORE_BASE64` (keystore کا base64)، `KEYSTORE_PASSWORD`، `KEY_ALIAS`.

## Firebase کی حفاظت (ضروری)
Firebase web `apiKey` ہر app میں network request کے ساتھ جاتی ہے، اسے 100% چھپانا ممکن نہیں؛
اس پراجیکٹ میں یہ code کے اندر encode + obfuscate ہے تاکہ APK کھولنے پر نظر نہ آئے۔ اصل حفاظت یہ ہے:
- Google Cloud Console → APIs & Services → Credentials → اپنی API key → **Application restrictions: Websites**
  اور `https://localhost/*` (APK کے لیے) اور اپنی website شامل کریں۔
- **API restrictions** میں صرف Identity Toolkit, Token Service اور Realtime Database والی APIs رکھیں۔
- Realtime Database کے **Security Rules** سخت رکھیں (user صرف اپنا ڈیٹا پڑھ سکے؛ balance صرف server/admin بدل سکے)۔
