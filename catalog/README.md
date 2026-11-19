# Catalog

Vetted parts for a personal video studio. The model is the one shadcn/ui uses: **a part is copied into your studio and from then on you own it.** There is no dependency to keep up with and nothing updates under you. If you change a part, it is yours; if a newer version is published, you choose whether to take it.

Every part has a card. The card says what the part does, where it came from, under which licence, and which HyperFrames version it was last checked with. Nothing enters the catalog without a card, and `create-video-engine catalog check` fails if a card is incomplete.

## Layout

```
catalog/<kind>/<id>/part.json
```

`kind` is one of:

| kind | what it is |
|---|---|
| `scene` | a scene block in HyperFrames' composition format |
| `motion` | a motion helper (springs, carry-over between cuts) |
| `check` | a measurement run on a video before delivery |
| `sound` | music, cue sounds, a sound source |
| `tool` | a command or helper that prepares material |

The folder names must match the card's `kind` and `id`.

## Card format

```json
{
  "id": "music-scorer",
  "kind": "sound",
  "title": "Music scorer",
  "what_it_does": "One sentence.",
  "when_to_use": "When an agent should reach for it, and when not.",
  "source": { "repo": "...", "url": "https://...", "licence": "own", "how": "own code" },
  "verified_with": { "hyperframes": "0.9.67", "date": "2026-11-19" },
  "files": ["src/music/score.mjs"],
  "example": null,
  "requirements": ["D2"],
  "notes": "optional"
}
```

- `id`: lowercase letters, digits, hyphens.
- `source.licence`: `MIT`, `Apache-2.0`, `CC0`, `CC-BY-4.0` or `own` (our code). A non-commercial licence (`PolyForm-Noncommercial`, `CC-BY-NC-*`) is allowed only for a **link-only** card.
- `source.how`: `own code` (we wrote it), `copied` (code or text from an open-licensed source, with its notice kept) or `link-only`.
- `files`: paths inside this repository, all must exist. A link-only card has none: nothing from a closed or non-commercial source is copied, not code and not text. We read it for the idea and write our own.
- `example`: path to a working example, or `null`.
- `requirements`: IDs from `docs/REQUIREMENTS.md` the part serves.
- `notes` (optional): anything a reader must know, such as why one card covers several variants.

## Commands

```
npx create-video-engine catalog check [--dir <catalog-dir>] [--json]   exit 0 ok, 1 invalid cards
npx create-video-engine catalog list  [--dir <catalog-dir>] [--json]   id, kind, title
```

## Adding a part

1. Put the files in the repository and write the card.
2. Run `catalog check` until it passes.
3. Record the idea's origin and status in `docs/HARVEST.md`.
