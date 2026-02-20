# Stroke of Genius - Build Progress Notes

## Project Status: CORE BUILD COMPLETE
**Started:** 2026-02-20
**Last Updated:** 2026-02-20 (Session 1)

---

## Completed Tasks
- [x] Project planning and structure
- [x] index.html - Main app structure with all views
- [x] styles.css - British lake summer aesthetic (blues, greens, cream)
- [x] db.js - IndexedDB operations for local storage
- [x] targets.js - Monthly goal calculations for 43yo/177cm/80kg male
- [x] ocr.js - Tesseract.js integration for reading Concept 2 displays
- [x] charts.js - Chart.js visualizations (split trend, progression)
- [x] app.js - Main application logic
- [x] manifest.json - PWA configuration
- [x] service-worker.js - Offline capability
- [x] SVG app icons (192x192 and 512x512)
- [x] Icon generator utility (generate-icons.html)

## Files Created
```
/Rowing App
├── index.html              ✓ Complete
├── styles.css              ✓ Complete
├── app.js                  ✓ Complete
├── db.js                   ✓ Complete
├── ocr.js                  ✓ Complete
├── charts.js               ✓ Complete
├── targets.js              ✓ Complete
├── manifest.json           ✓ Complete
├── service-worker.js       ✓ Complete
├── generate-icons.html     ✓ Utility to create PNG icons
├── icons/
│   ├── icon-192.svg        ✓ Complete
│   └── icon-512.svg        ✓ Complete
├── Photo template.jpg      (User's reference image)
└── PROGRESS_NOTES.md       (This file)
```

---

## Human Input Needed Tonight

### 1. Generate PNG Icons (Required for some mobile browsers)
- Open `generate-icons.html` in Chrome
- Click "Download" for each icon size
- Save to `icons/` folder as `icon-192.png` and `icon-512.png`

### 2. Test the App Locally
- Need to serve from a local web server (not file://)
- Options:
  - Python: `python -m http.server 8000`
  - Node: `npx serve`
  - VS Code: Live Server extension
- Then open `http://localhost:8000` in browser

### 3. GitHub Setup & Deployment
- Create a new GitHub repository
- Push the code
- Enable GitHub Pages (Settings → Pages → Source: main branch)
- The app will be available at: `https://[username].github.io/[repo-name]/`

### 4. Test on Phone
- Navigate to the GitHub Pages URL on your phone
- Test camera/OCR capture
- Test "Add to Home Screen" installation
- Test offline functionality

---

## Decisions Made During Build

1. **Color Palette (British Lake Summer)**
   - Lake blue: #4A90A4 (primary)
   - Lake light: #7DB8C9
   - Reed green: #7BA17B
   - Cream: #F5F1E8 (background)
   - Slate: #2C3E50 (text)

2. **Target Progression System**
   - Month 1: 8,000m total, 2:30/500m split target
   - Each month: +15% distance, -3 seconds split
   - Limits: Max 100km/month, min 1:45 split

3. **OCR Strategy**
   - Tesseract.js with preprocessing (grayscale, contrast, threshold)
   - Pattern matching for Concept 2 display layout
   - Manual entry fallback always available

4. **Data Storage**
   - IndexedDB with two stores: workouts, settings
   - Export/import as JSON for backup
   - All data stays on device (privacy-first)

5. **PWA Features**
   - Installable on home screen
   - Works offline after first load
   - Camera access for photo capture

---

## Known Limitations / Future Improvements

1. **OCR Accuracy**: LCD displays can be tricky. Manual entry fallback is always available.

2. **No Cloud Sync**: Data is device-only. Export/import JSON for backup.

3. **Icons**: SVG icons work in most browsers, but PNG versions needed for full compatibility. Generator utility provided.

---

## App Features Summary

### Dashboard
- Monthly stats (sessions, distance, time)
- Progress bars for distance and split targets
- Split trend chart (last 10 sessions)
- Last session summary
- Dynamic insights

### Capture
- Camera capture with viewfinder
- Tesseract.js OCR processing
- Manual entry form with validation
- Date, time, distance, split, SPM, notes fields

### History
- Filterable list (All, Month, Week)
- Tap to edit any workout
- Delete individual workouts

### Targets
- User profile display (43yo, 177cm, 80kg)
- Current monthly targets
- Progression chart (monthly averages)
- Milestone achievements

### Settings
- Edit profile (age, height, weight)
- Export data (JSON)
- Import data
- Reset all data (with confirmation)

---

## Technical Notes

### Concept 2 PM3 Display Info
- Press "Change Display" to cycle views
- Summary screen shows total distance after workout
- Key metrics: Time, Distance, Avg Split (/500m), SPM

### OCR Patterns Used
```javascript
// Time: mm:ss or h:mm:ss
/(\d{1,2}):(\d{2})(?::(\d{2}))?/

// Split with /500m marker
/(\d):(\d{2})(?:\.(\d))?.*?(?:\/500|500m)/

// Average split
/(\d):(\d{2})(?:\.(\d))?.*?ave/

// Strokes per minute
/(\d{2,3})\s*(?:s\/m|spm)/

// Distance
/(\d{1,6})\s*m(?:eters)?/
```

---

## Session Log

### Session 1 - 2026-02-20
- Full app build completed
- All core features implemented
- Ready for testing and GitHub deployment
- Waiting for human to test OCR with real photos
