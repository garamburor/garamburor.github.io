/** What a project's file says about it, in the header between its two `---` lines. */
export interface ProjectFile {
  title: string;
  description?: string;
  year?: string;
  role?: string;
  tools?: string;
  tags: string[];
  /** Address of the picture at the top */
  cover?: string;
  /** Whether it has the player with the TP-7's songs */
  songs: boolean;
  /** The page itself, in Markdown */
  body: string;
}

/** Reads a project's file (see src/projects/_how-to-write.md). */
export function parseProject(text: string): ProjectFile {
  const [, header = '', body = text] =
    /^---\r?\n(.*?)\r?\n---[^\S\n]*(?:\n(.*))?$/s.exec(text)?.map((part) => part ?? '') ?? [];
  const fields = new Map<string, string>();
  for (const line of header.split('\n')) {
    const colon = line.indexOf(':');
    if (colon > 0) fields.set(line.slice(0, colon).trim(), line.slice(colon + 1).trim());
  }
  // An empty line of the header counts as left out
  const field = (name: string) => fields.get(name) || undefined;
  return {
    title: field('title') ?? '',
    description: field('description'),
    year: field('year'),
    role: field('role'),
    tools: field('tools'),
    tags: (field('tags') ?? '')
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),
    cover: field('cover'),
    songs: field('songs') === 'yes',
    body: body.trim(),
  };
}
