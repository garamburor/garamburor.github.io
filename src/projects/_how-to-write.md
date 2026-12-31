# How to write a project

Each project in the USB key is one file in this folder. Its file name is also
its link: `sol.md` opens at `/work#sol`. Which folder it is in, and in which
order, is set in `src/content.ts` under `work.projects`.

The lines between the two `---` are the header. Leave a line empty, or take it
out, and it isn't shown:

- `title`: the name under the icon. The only one that is required.
- `description`: one line, shown by Get Info.
- `year`, `role`, `tools`: shown under the title.
- `tags`: separated by commas, shown by Get Info.
- `cover`: a picture shown at the top, such as `/media/projects/sol.jpg`
  (the file goes in `public/media/projects/`).
- `songs`: `yes` adds a player with the TP-7's songs.

Everything below the header is the page itself, in Markdown: `## Heading`,
`**bold**`, `[link](https://…)`, `- list` and `![description](/media/projects/photo.jpg)`.

Photos go in `public/media/projects/`. Put one after another, each on its own line, and
they share a grid of equal tiles; pressing one opens it in full. The text between the
`[ ]` is the caption shown under it, or leave it empty for none:

```
![The finished desk](/media/projects/desk/finished.jpg)
![](/media/projects/desk/sketch.jpg)
```

About 2000 px on the longest side is enough; phone photos are often far larger and slow
to load.

To embed a video or a playlist, paste the `<iframe …></iframe>` code from the
site's "Share → Embed" button on its own line.
