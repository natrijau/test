import type { Card } from '../db/schema';
import { newCard } from '../db/schema';
import { putMedia } from '../db/queries';

const DATA_URL_RE = /data:([^;]+);base64,([A-Za-z0-9+/=]+)/g;

async function dataUrlToBlob(mime: string, base64: string): Promise<Blob> {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/**
 * Remplace les data:URL par des refs media/<id> et stocke les blobs.
 */
async function extractMedia(markdown: string): Promise<string> {
  const matches = [...markdown.matchAll(DATA_URL_RE)];
  if (matches.length === 0) return markdown;
  const replacements = new Map<string, string>();
  for (const m of matches) {
    const [full, mime, b64] = m;
    if (replacements.has(full)) continue;
    const blob = await dataUrlToBlob(mime, b64);
    const id = await putMedia(mime, blob);
    replacements.set(full, `media/${id}`);
  }
  let out = markdown;
  for (const [from, to] of replacements) out = out.split(from).join(to);
  return out;
}

interface ParsedCard {
  card: Card;
  isUpdate: boolean;
}

function parseMetaLine(line: string): Partial<Card> {
  const m = line.match(/<!--\s*bankiz:(.*?)\s*-->/);
  if (!m) return {};
  const out: Partial<Card> = {};
  for (const kv of m[1].split(/\s+/)) {
    const [k, v] = kv.split('=');
    if (!k || v === undefined) continue;
    switch (k) {
      case 'id': out.id = v; break;
      case 'ease': out.easeFactor = parseFloat(v); break;
      case 'interval': out.interval = parseInt(v, 10); break;
      case 'reps': out.repetitions = parseInt(v, 10); break;
      case 'lapses': out.lapses = parseInt(v, 10); break;
      case 'due': out.dueDate = new Date(v).getTime(); break;
    }
  }
  return out;
}

function parseTagsLine(line: string): string[] {
  const m = line.match(/\*\*Tags:\*\*\s*(.+)/i);
  if (!m) return [];
  return m[1].split(/\s+/).map((t) => (t.startsWith('#') ? t.slice(1) : t)).filter(Boolean);
}

/**
 * Parse le format d'export. Sépare par "---" entre cartes.
 * Cherche dans chaque bloc: meta, Tags, ### Recto, ### Verso.
 */
export async function parseMarkdown(md: string): Promise<ParsedCard[]> {
  const withRefs = await extractMedia(md);
  // Sépare les cartes : lignes contenant uniquement ---
  const blocks = withRefs.split(/^\s*---\s*$/m);
  const parsed: ParsedCard[] = [];
  for (const block of blocks) {
    if (!/###\s*Recto/i.test(block)) continue;
    const lines = block.split(/\r?\n/);
    const meta: Partial<Card> = {};
    let tags: string[] = [];
    const frontLines: string[] = [];
    const backLines: string[] = [];
    let section: 'none' | 'front' | 'back' = 'none';
    for (const line of lines) {
      if (/<!--\s*bankiz:/.test(line)) Object.assign(meta, parseMetaLine(line));
      else if (/^\*\*Tags:\*\*/i.test(line)) tags = parseTagsLine(line);
      else if (/^###\s*Recto/i.test(line)) { section = 'front'; continue; }
      else if (/^###\s*Verso/i.test(line)) { section = 'back'; continue; }
      else if (/^##\s+Card/i.test(line)) { section = 'none'; continue; }
      else if (/^#\s+/i.test(line)) continue;
      else if (section === 'front') frontLines.push(line);
      else if (section === 'back') backLines.push(line);
    }
    if (tags.length === 0) {
      tags = ['importé'];
    }
    const isUpdate = Boolean(meta.id);
    const card = newCard({
      ...meta,
      tags,
      front: frontLines.join('\n').trim(),
      back: backLines.join('\n').trim(),
    });
    parsed.push({ card, isUpdate });
  }
  return parsed;
}
