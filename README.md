# Sushmitha & Anil — Interactive Wedding Invitation (Angular)

Five pages, using your own artwork:
1. **Sealed envelope** – tap the SA seal: it splits and the envelope flaps swing open (gold sparks, music starts).
2. **Wedding of Sushmitha & Anil** – petals fall; *View Events* opens page 3 with a circular reveal.
3. **Wedding Events** – the cards rise in one by one with a gold shimmer; *Next* slides up the gallery.
4. **Gallery** – swipe (or drag / use the arrows / ← →). After the last photo it starts again from the first.
5. **Venue Details** – tap the pin (or *Open in Maps*) to open Palace Grounds, Bengaluru in maps.

## Run
```powershell
npm install
npm start          # http://localhost:4200
```

## Change things (all in `src/app/invitation.config.ts`)
- **Gallery photos:** put your images in `public/assets/gallery/` and list them in `gallery`, in the order you want.
  (The four pink "Your photo" pictures there are placeholders.) Portrait photos fit best.
- **Venue name / city / map link:** `venueName`, `venueCity`, `mapsUrl`. For an exact pin, paste your Google Maps share link into `mapsUrl`.
- **Auto-advance gallery:** set `autoplayMs` to e.g. `4000`.
- **Music:** replace `public/assets/wedding-background-music.mp3`, or set `music` to `''` for none.
- **Page artwork:** `public/assets/page1…page5` (keep the same file names and, for pages 2–5, the 9:16 shape).

## Save as MP4 (1080×1920, H.264, 30 fps, AAC)
One-time: install FFmpeg, then
```powershell
npx playwright install chromium
```
Use two terminals:
```powershell
npm start               # terminal 1
npm run export-server   # terminal 2
```
Open the site, go to the last page and click **Save invitation as video** (1–2 minutes). The MP4 downloads as
`Sushmitha-Anil-Wedding-Invitation.mp4`. It plays the whole flow: seal, petals page, events, every gallery photo
(looping back to the first), and the venue page, with music. `tools/intro.mp4` is placed at the start; delete it for no intro.
