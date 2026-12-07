// Repinta cuadros de la captura al estilo ilustración con Gemini.
//   node repintar.mjs <modelo> <entrada.png> [<entrada2.png> …]
// Guarda <entrada>.pintado.png junto a cada original. Lee GEMINI_API_KEY de ~/acteck/ciudad/.env.local.
import fs from 'node:fs';
const env = Object.fromEntries(fs.readFileSync('/Users/mbappejr/acteck/ciudad/.env.local', 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
const [modelo, ...archivos] = process.argv.slice(2);
const PROMPT = `Repaint this oblique aerial photo as a crisp, highly detailed illustration of a miniature city, in the style of a polished modern city-builder game (clean digital painting, like a hand-painted isometric diorama).
Rules:
- Keep EXACTLY the same layout, perspective, framing, building footprints, roads, lots, trees and vehicles positions. Do not add, remove or move anything. Same image size.
- Roofs: clean flat planes with crisp edges; corrugated/sawtooth industrial roofs drawn as neat parallel lines; small rooftop details (AC units, skylights) as tidy shapes.
- Roads: smooth dark asphalt with crisp white and yellow lane markings, clean sidewalks and curbs.
- Vehicles: every car, truck and trailer drawn crisp and readable with clean colors and tiny highlights.
- Vegetation: trees as round fluffy canopies with soft shading; grass and dirt lots as clean textured fills.
- Colors: warm, sunny, slightly saturated palette; soft late-morning light with gentle shadows toward the bottom-right; no haze.
- No blur, no photo noise, no melted geometry, no text, no labels, no borders.`;
for (const f of archivos) {
  const t0 = Date.now();
  const body = {
    contents: [{ role: 'user', parts: [{ text: PROMPT }, { inline_data: { mime_type: 'image/png', data: fs.readFileSync(f).toString('base64') } }] }],
    generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '1:1' } },
  };
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY }, body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok) { console.log('✗', f, r.status, JSON.stringify(j.error || j).slice(0, 300)); continue; }
  const parte = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData || p.inline_data);
  if (!parte) { console.log('✗ sin imagen', f, JSON.stringify(j).slice(0, 300)); continue; }
  const datos = (parte.inlineData || parte.inline_data).data;
  const salida = f.replace(/\.png$/, `.pintado-${modelo.replace(/[^a-z0-9.]/gi, '')}.png`);
  fs.writeFileSync(salida, Buffer.from(datos, 'base64'));
  console.log('✓', salida, `${((Date.now() - t0) / 1000).toFixed(1)} s`, j.usageMetadata ? JSON.stringify(j.usageMetadata) : '');
}
