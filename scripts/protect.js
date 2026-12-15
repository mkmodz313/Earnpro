// Runs in CI on a COPY of www/ (dist/www). Obfuscates inline <script> blocks so that
// strings (including the already-encoded Firebase config) are not readable in the APK.
// If obfuscation of any block fails or produces invalid JS, the original block is kept.
const fs = require('fs');
const path = require('path');
let JSO;
try { JSO = require('javascript-obfuscator'); } catch (e) { console.log('obfuscator missing, skipping'); process.exit(0); }

const file = path.join(process.argv[2] || 'dist/www', 'index.html');
let html = fs.readFileSync(file, 'utf8');
let n = 0, kept = 0;
html = html.replace(/<script>([\s\S]*?)<\/script>/g, (m, code) => {
  if (!code.trim()) return m;
  try {
    const out = JSO.obfuscate(code, {
      compact: true,
      simplify: true,
      stringArray: true,
      stringArrayThreshold: 0.8,
      stringArrayEncoding: ['base64'],
      stringArrayRotate: true,
      stringArrayShuffle: true,
      splitStrings: true,
      splitStringsChunkLength: 6,
      identifierNamesGenerator: 'hexadecimal',
      renameGlobals: false,        // inline onclick="..." handlers need the global names
      selfDefending: false,
      debugProtection: false,
      controlFlowFlattening: false,
      deadCodeInjection: false,
      unicodeEscapeSequence: false,
      target: 'browser'
    }).getObfuscatedCode();
    new Function(out);              // syntax check only (not executed)
    n++;
    return '<script>' + out + '</script>';
  } catch (e) {
    kept++;
    console.warn('block kept as-is:', e.message.slice(0, 120));
    return m;
  }
});
fs.writeFileSync(file, html);
console.log(`protect: obfuscated ${n} script block(s), kept ${kept} unchanged`);
