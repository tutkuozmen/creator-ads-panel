# Creator Ads Panel

A panel for a brand's creator ads. It shows which creators are in the brand's running ads, and it lets the team leave notes on each ad. Claude Code reads the notes and does the follow-up.

I don't write code. I built this with Claude Code. It is a concept version of a panel I made for a marketing team, rebuilt from scratch with public data only.

**Live version:** https://tutkuozmen.github.io/creator-ads-panel/

![Creator Ads Panel: summary, filters and the ad grid](docs/screenshot.jpg)

## What it does

- **Ad grid.** Every running ad of the brand, with filters for creator, media, landing page, start date and notes.
- **Ad details.** Click an ad to see when it started, how long it has been live, its place in the Ad Library's impressions order, its landing page and the creator's other ads.
- **Notes by role.** The media buyer, the influencer marketing lead and the marketing manager each add notes to the ads they care about.
- **Claude Code does the follow-up.** When someone says "look at the notes", Claude Code reads the new notes and:
  - turns requests into tasks in `tasks.md`
  - writes creator rules and usage rights into the creator's record (`data/creators.json`), which shows up in the panel
  - logs observations in `insights.md`
  - marks each note as done, with one line saying what it did

The steps are in [`.claude/skills/process-notes/SKILL.md`](.claude/skills/process-notes/SKILL.md).

| Ad details and the creator's record | A note after Claude Code processed it |
|---|---|
| ![Ad details](docs/details.jpg) | ![A processed note](docs/notes.jpg) |

Ad images are shown as placeholders in these screenshots and on the live version.

## The data

- Source: [Meta Ad Library](https://www.facebook.com/ads/library/), United States, active ads of one brand (Grüns). Snapshot: 11 Dec 2026, 157 ads, 13 creators.
- The Ad Library shows only ads that are running now, so ended ads are not here. "Days live" is counted from each ad's start date.
- "Position" is the ad's place in the Ad Library's impressions order. Meta does not show the numbers, so there is no spend or results data here.
- Ad text is cut at about 260 characters.
- Ad images are not in this repo. On the live version you see a placeholder; open the ad in the Ad Library to see it.

## Run it on your computer

Needs Python 3. Nothing to install.

```
python3 serve.py
```

Then open http://localhost:8765. Notes you add are saved to `data/notes.json`. On the live version there is no server, so a note stays in your own browser.

After changing a data file, rebuild the page:

```
python3 build.py
```

## Files

| File | What it is |
|---|---|
| `index.html` | The panel. `build.py` writes the data and the default view into it. |
| `app.js` | Filters, ad details and notes. |
| `build.py` | Rebuilds `index.html` from the data files. |
| `serve.py` | Runs the panel locally and saves notes. |
| `data/ads.json` | The Ad Library snapshot. |
| `data/notes.json` | The team's notes. |
| `data/creators.json` | One record per creator, filled from notes. |
| `tasks.md`, `insights.md` | Where Claude Code writes the follow-up. |

## Note

This is a concept project built on public data. It is not affiliated with Grüns or with the creators shown.

Made by Tutku Özmen · [LinkedIn](https://www.linkedin.com/in/tutku-ozmen/)
