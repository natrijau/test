// Stub minimal pour `util` côté navigateur — couvre l'usage de `printf`
// (inspect) sans embarquer le polyfill Node complet.
export function inspect(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export default { inspect };
