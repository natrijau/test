import type { Card, MediaBlob } from '../db/schema';
import { getMedia } from '../db/queries';

const MEDIA_RE = /media\/([0-9a-fA-F-]{36})/g;

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(r.error);
    r.onload = () => resolve(r.result as string);
    r.readAsDataURL(blob);
  });
}

/**
 * Transforme les refs media/<id> en data:URL inlinées, pour export autonome.
 */
async function inlineMedia(markdown: string): Promise<string> {
  const ids = new Set<string>();
  for (const m of markdown.matchAll(MEDIA_RE)) ids.add(m[1]);
  const map = new Map<string, string>();
  for (const id of ids) {
    const media = await getMedia(id);
    if (!media) continue;
    map.set(id, await blobToDataUrl(media.blob));
  }
  return markdown.replace(MEDIA_RE, (full, id: string) => map.get(id) ?? full);
}

function fmtDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export async function cardToMarkdown(card: Card): Promise<string> {
  const front = await inlineMedia(card.front);
  const back = await inlineMedia(card.back);
  const tagLine = card.tags.map((t) => `#${t}`).join(' ');
  const meta =
    `<!-- bankiz:id=${card.id} ease=${card.easeFactor.toFixed(2)} ` +
    `interval=${card.interval} reps=${card.repetitions} lapses=${card.lapses} ` +
    `due=${fmtDate(card.dueDate)} -->`;
  return [
    `## Card ${card.id.slice(0, 8)}`,
    meta,
    `**Tags:** ${tagLine}`,
    ``,
    `### Recto`,
    front.trim(),
    ``,
    `### Verso`,
    back.trim(),
  ].join('\n');
}

export async function cardsToMarkdown(cards: Card[], title = 'Export Bankiz'): Promise<string> {
  const today = fmtDate(Date.now());
  const header = `# ${title} — ${today}\n<!-- bankiz:version=1 -->\n`;
  const blocks: string[] = [];
  for (const c of cards) blocks.push(await cardToMarkdown(c));
  return header + '\n' + blocks.join('\n\n---\n\n') + '\n';
}

export function downloadMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
