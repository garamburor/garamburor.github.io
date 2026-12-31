import { describe, expect, it } from 'vitest';
import { itemFromHash, pathOf, root, sortItems, type Folder } from './items';
import { parseProject } from './projectFile';

describe('USB key', () => {
  it('has every folder, with a title for every project', () => {
    expect(root.items.map(({ name }) => name)).toEqual([
      'Hardware',
      'Software',
      'Misc',
      'Music',
      'README.txt',
    ]);
    for (const folder of root.items) {
      if (folder.type !== 'folder') continue;
      for (const project of folder.items) expect(project.name).not.toBe('');
    }
  });

  it('finds an item by its link', () => {
    const sol = itemFromHash('#sol');
    expect(sol?.name).toBe('SOL');
    expect(pathOf(sol!)).toEqual(['Projects', 'Hardware']);
    expect(itemFromHash('')).toBeNull();
    expect(itemFromHash('#nothing')).toBeNull();
  });

  it('sorts by name and by kind', () => {
    const names = (key: 'name' | 'kind', folder: Folder = root) =>
      sortItems(folder.items, key).map(({ name }) => name);
    expect(names('name')).toEqual(['Hardware', 'Misc', 'Music', 'README.txt', 'Software']);
    expect(names('kind')).toEqual(['Hardware', 'Misc', 'Music', 'Software', 'README.txt']);
  });
});

describe('project file', () => {
  it('reads the header and the page', () => {
    const file = parseProject(
      '---\ntitle: Time: a clock\nyear: 2025\nrole:\ntags: wood, brass\nsongs: yes\n---\n\n## Hi\n\n---\n\nEnd\n',
    );
    expect(file.title).toBe('Time: a clock');
    expect(file.year).toBe('2025');
    expect(file.role).toBeUndefined();
    expect(file.tags).toEqual(['wood', 'brass']);
    expect(file.songs).toBe(true);
    expect(file.body).toBe('## Hi\n\n---\n\nEnd');
  });

  it('allows a file with only a header', () => {
    expect(parseProject('---\ntitle: SOL\n---\n').body).toBe('');
    expect(parseProject('---\ntitle: SOL\n---').title).toBe('SOL');
  });
});
