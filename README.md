# Stroke of Genius

A Progressive Web App for tracking rowing progress on Concept 2 ergometers.

**Features:**
- Camera capture with OCR to read your Concept 2 display
- Track time, distance, split, and strokes per minute
- Progress charts and insights
- Monthly targets with progressive goals
- Works offline once installed
- Clean British lakeside aesthetic

## Quick Start

1. Visit the app URL in your mobile browser
2. Tap "Add to Home Screen" to install
3. After a workout, open the app and capture your display
4. Review the extracted data and save

## For Developers

### Local Development

Serve the files with any static file server:

```bash
# Python
python -m http.server 8000

# Node.js
npx serve

# Then open http://localhost:8000
```

### Deploy to GitHub Pages

1. Push to GitHub
2. Go to Settings → Pages
3. Set Source to "main" branch
4. Your app will be live at `https://[username].github.io/[repo-name]/`

### Generate PNG Icons

1. Open `generate-icons.html` in Chrome
2. Download both icon sizes
3. Save to `icons/` folder

## Tech Stack

- Vanilla JavaScript (no build step)
- Tesseract.js for OCR
- Chart.js for visualizations
- IndexedDB for local storage
- Service Worker for offline support

## License

MIT
