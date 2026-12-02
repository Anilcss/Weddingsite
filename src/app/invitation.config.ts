// ──────────────────────────────────────────────────────────────
//  Everything you are likely to change lives in this one file.
// ──────────────────────────────────────────────────────────────
export const INVITE = {
  // Venue page (page 5)
  venueName: 'Palace Grounds',
  venueCity: 'Bengaluru, Karnataka',
  // Opens Google Maps (or the maps app on a phone) pointing at Palace Grounds, Bangalore.
  // For an exact pin, paste your own Google Maps share link here.
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Palace+Grounds+Bengaluru',

  // Gallery (page 4): put your photos in public/assets/gallery and list them here, in order.
  // After the last photo the gallery starts again from the first.
  gallery: [
    'assets/gallery/photo-1.jpeg',
    'assets/gallery/photo-2.jpeg',
    'assets/gallery/photo-3.jpeg',
    'assets/gallery/photo-4.jpeg',
  ],
  autoplayMs: 0,        // 0 = change photo only on swipe; e.g. 4000 = also change every 4 seconds

  // Background music (starts when the seal is tapped). Set to '' for no music.
  music: 'assets/wedding-background-music.mp3',

  // Address of the MP4 helper server (npm run export-server)
  exportUrl: 'http://localhost:4300/export',
};
