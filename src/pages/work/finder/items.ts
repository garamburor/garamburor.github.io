/**
 * What is on the USB key: the folders listed in content.ts, with the files of
 * src/projects/ in them. Every item has an id, which is also its link
 * (/work#id).
 */
import { content } from '../../../content';
import { parseProject, type ProjectFile } from './projectFile';

interface ItemBase {
  id: string;
  name: string;
  /** The folder it is in; null for the first one */
  parent: Folder | null;
}

export interface Folder extends ItemBase {
  type: 'folder';
  items: Item[];
}

export interface Project extends ItemBase {
  type: 'project';
  file: ProjectFile;
}

export interface TextFile extends ItemBase {
  type: 'text';
  text: string;
}

export type Item = Folder | Project | TextFile;

/** As shown in the list and by Get Info. Also the order of "Sort by Kind". */
export const KINDS: Record<Item['type'], string> = {
  folder: 'Folder',
  project: 'Project',
  text: 'Plain text',
};

// Vite puts the text of these files in the build
const files = import.meta.glob<string>(['/src/projects/*.{md,txt}', '!**/_*'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

function readFile(name: string): string {
  const text = files[`/src/projects/${name}`];
  if (text === undefined) throw new Error(`content.ts lists a project without a file: ${name}`);
  return text;
}

function buildRoot(): Folder {
  const { name, folders } = content.work.projects;
  const root: Folder = { type: 'folder', id: 'projects', name, parent: null, items: [] };
  for (const { id, name, projects } of folders) {
    const folder: Folder = { type: 'folder', id, name, parent: root, items: [] };
    folder.items = projects.map((id) => {
      const file = parseProject(readFile(`${id}.md`));
      return { type: 'project', id, name: file.title, parent: folder, file };
    });
    root.items.push(folder);
  }
  root.items.push({
    type: 'text',
    id: 'readme',
    name: 'README.txt',
    parent: root,
    text: readFile('README.txt'),
  });
  return root;
}

/** The folder the USB key opens. */
export const root = buildRoot();

const allItems = (item: Item): Item[] =>
  item.type === 'folder' ? [item, ...item.items.flatMap(allItems)] : [item];

const byId = new Map(allItems(root).map((item) => [item.id, item]));

/** The item a link's hash ("#sol") opens, or null. */
export const itemFromHash = (hash: string): Item | null =>
  byId.get(hash.slice(1).toLowerCase()) ?? null;

export const linkTo = (item: Item) => `/work#${item.id}`;

/** The names of the folders it is in, from the first one. */
export function pathOf(item: Item): string[] {
  return item.parent ? [...pathOf(item.parent), item.parent.name] : [];
}

export type SortKey = 'name' | 'kind';

const kindOrder = Object.keys(KINDS);

/** Items in the order of "Sort by". By kind, those of the same kind go by name. */
export function sortItems(items: Item[], key: SortKey): Item[] {
  const byName = (a: Item, b: Item) =>
    a.name.localeCompare(b.name, 'en', { sensitivity: 'base', numeric: true });
  const byKind = (a: Item, b: Item) => kindOrder.indexOf(a.type) - kindOrder.indexOf(b.type);
  return [...items].sort((a, b) => (key === 'kind' && byKind(a, b)) || byName(a, b));
}
