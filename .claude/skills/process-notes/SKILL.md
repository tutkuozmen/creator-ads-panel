---
name: process-notes
description: Reads the team's new notes in the Creator Ads Panel and does the follow-up. Turns requests into tasks, writes creator rules and usage rights into the creator's record, logs observations as insights, marks each note as processed and rebuilds the page. Use when the user says "look at the notes", "process the notes", "I added notes", "notlara bak", "notlara bakar mısın", "not ekledim".
---

# Process notes

The panel's notes live in `data/notes.json`. The team (media buyer, influencer marketing, marketing manager) writes them from the panel. This skill is the part where Claude Code does the work.

## Steps

1. Read `data/notes.json` and pick the notes with `"status": "new"`. If there are none, say so and stop.
2. For each new note, read the ad it is about in `data/ads.json` (match `library_id`) so you know the advertiser, creator, media, start date and landing page.
3. Decide what the note is. One note can be more than one of these.

   | The note... | Where it goes |
   |---|---|
   | asks for something to be done ("let's use this in ads", "test a static version", "cut the first 3 seconds", "ask the creator") | a new task in `tasks.md` |
   | states a rule or a right for a creator ("contract doesn't allow paid use", "only one ad at a time", "rights end in March") | the creator's record in `data/creators.json`: `key_rule` for the one thing to remember, `rights` for usage rights |
   | says something worth knowing about a creator (how they work, a guess about their deal) | the creator's record, `notes` field |
   | is an observation or a guess about an ad or the brand (why something works, what is missing) | a line in `insights.md` |

4. Write the updates.
   - `tasks.md`: add `- [ ] T### · from n### (Role, D Mon YYYY) · ad #rank (advertiser) · the task`. Next free task number.
   - `data/creators.json`: create the record if it doesn't exist. Keep what is already there and add to it. Add the note id to `sources` and set `updated` to today.
   - `insights.md`: add `- D Mon YYYY · n### · Role · ad #rank (advertiser, media): the insight in one or two sentences.`
5. Mark the note: `"status": "processed"` and `"outcome"`: one short sentence saying what was done and where (for example "Added to insights.md and to Hannah Brown's record.").
6. Run `python3 build.py` so the page shows the changes.
7. Tell the user, note by note, what you did. Show any task or rule you wrote.

## Rules

- Keep the author's meaning. Don't add claims they didn't make. A guess stays a guess: write "guess" or "not confirmed".
- Never change the text of a note.
- If it is not clear what a note wants, leave it as `new` and ask the user. Don't guess.
- Tasks that involve contacting a creator, spending money or changing live ads are only written as tasks. Never do them.
- This repo is public. No personal data, no employer names or data, no private numbers.
- Plain, short sentences. No em dashes.
