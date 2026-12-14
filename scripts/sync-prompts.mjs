// Menyalin js/ai-prompts.js ke supabase/functions/moneva-ai/prompts.js
// agar prompt di browser (mode lokal) dan di server (mode cloud) selalu sama.
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const src = path.join(root, 'js/ai-prompts.js');
const dst = path.join(root, 'supabase/functions/moneva-ai/prompts.js');
fs.copyFileSync(src, dst);
console.log('Disalin:', path.relative(root, src), '→', path.relative(root, dst));
