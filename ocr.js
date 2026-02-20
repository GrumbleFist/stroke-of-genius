/**
 * Stroke of Genius - OCR Module
 * Tesseract.js integration for reading Concept 2 displays
 *
 * Concept 2 PM3/PM5 Display Layout (typical):
 * - Large number at top: Time (mm:ss or h:mm:ss)
 * - Middle row: Current split (/500m)
 * - Next row: Average split (ave /500)
 * - Bottom: Strokes per minute (s/m) or distance
 *
 * OCR Strategy:
 * 1. Pre-process image for better LCD recognition
 * 2. Extract all text
 * 3. Use regex patterns to identify values
 * 4. Return structured data
 */

const OCRManager = {
    worker: null,
    isInitialized: false,
    initializationPromise: null,

    /**
     * Initialize Tesseract worker
     */
    async init() {
        if (this.isInitialized) return;
        if (this.initializationPromise) return this.initializationPromise;

        this.initializationPromise = (async () => {
            try {
                console.log('Initializing Tesseract OCR...');

                // Create worker with CDN
                this.worker = await Tesseract.createWorker('eng', 1, {
                    logger: m => {
                        if (m.status === 'recognizing text') {
                            this.updateProgress(Math.round(m.progress * 100));
                        }
                    }
                });

                // Configure for LCD display recognition
                await this.worker.setParameters({
                    tessedit_char_whitelist: '0123456789:./msave',
                    tessedit_pageseg_mode: '6', // Uniform block of text
                });

                this.isInitialized = true;
                console.log('Tesseract initialized');
            } catch (error) {
                console.error('Failed to initialize Tesseract:', error);
                throw error;
            }
        })();

        return this.initializationPromise;
    },

    /**
     * Update progress indicator
     * @param {number} percent - Progress percentage
     */
    updateProgress(percent) {
        const progressBar = document.getElementById('ocrProgress');
        if (progressBar) {
            progressBar.style.width = `${percent}%`;
        }
    },

    /**
     * Process an image and extract rowing data
     * @param {HTMLCanvasElement|HTMLImageElement|Blob} image - Image to process
     * @returns {Promise<Object>} - Extracted data
     */
    async processImage(image) {
        await this.init();

        try {
            console.log('Starting OCR processing...');

            // Perform OCR
            const result = await this.worker.recognize(image);
            const text = result.data.text;

            console.log('OCR Raw text:', text);
            console.log('OCR Confidence:', result.data.confidence);

            // Parse the extracted text
            const parsedData = this.parseConceptDisplay(text);

            console.log('Parsed data:', parsedData);

            // Determine if we got enough useful data
            const hasUsefulData = parsedData.splitSeconds || parsedData.timeSeconds || parsedData.distance;

            return {
                success: hasUsefulData,
                rawText: text,
                data: parsedData,
                confidence: result.data.confidence,
                debugInfo: `Raw: "${text.substring(0, 200)}..." | Confidence: ${result.data.confidence}%`
            };
        } catch (error) {
            console.error('OCR processing failed:', error);
            return {
                success: false,
                error: error.message,
                data: null,
                debugInfo: `Error: ${error.message}`
            };
        }
    },

    /**
     * Parse Concept 2 display text into structured data
     * @param {string} text - Raw OCR text
     * @returns {Object} - Parsed rowing data
     */
    parseConceptDisplay(text) {
        const data = {
            timeSeconds: null,
            distance: null,
            splitSeconds: null,
            spm: null
        };

        // Normalize text
        const normalized = text
            .replace(/[oO]/g, '0') // Common OCR mistake
            .replace(/[lI]/g, '1') // Common OCR mistake
            .replace(/\s+/g, ' ')
            .trim();

        const lines = normalized.split('\n').filter(l => l.trim());

        console.log('Parsing lines:', lines);

        // Pattern for time (mm:ss or h:mm:ss)
        // Usually the largest number at the top
        const timePattern = /(\d{1,2}):(\d{2})(?::(\d{2}))?/g;

        // Pattern for split time with /500m marker
        const splitPattern = /(\d):(\d{2})(?:\.(\d))?.*?(?:\/500|500m)/gi;

        // Pattern for average split
        const avgSplitPattern = /(\d):(\d{2})(?:\.(\d))?.*?ave/gi;

        // Pattern for strokes per minute
        const spmPattern = /(\d{2,3})\s*(?:s\/m|spm)/gi;

        // Pattern for distance (just meters)
        const distancePattern = /(\d{1,6})\s*m(?:eters)?(?!\/)(?![0-9])/gi;

        // Also check for standalone large numbers that might be distance
        const standaloneDistancePattern = /^(\d{3,6})$/;

        // Process each line
        for (const line of lines) {
            // Try to find average split (prioritize this)
            let match = avgSplitPattern.exec(line);
            if (match && !data.splitSeconds) {
                const mins = parseInt(match[1]);
                const secs = parseInt(match[2]);
                const dec = match[3] ? parseInt(match[3]) : 0;
                data.splitSeconds = mins * 60 + secs + dec / 10;
                console.log('Found avg split:', data.splitSeconds);
            }
            avgSplitPattern.lastIndex = 0;

            // Try to find any split if no avg split found
            if (!data.splitSeconds) {
                match = splitPattern.exec(line);
                if (match) {
                    const mins = parseInt(match[1]);
                    const secs = parseInt(match[2]);
                    const dec = match[3] ? parseInt(match[3]) : 0;
                    data.splitSeconds = mins * 60 + secs + dec / 10;
                    console.log('Found split:', data.splitSeconds);
                }
                splitPattern.lastIndex = 0;
            }

            // Try to find SPM
            match = spmPattern.exec(line);
            if (match && !data.spm) {
                data.spm = parseInt(match[1]);
                console.log('Found SPM:', data.spm);
            }
            spmPattern.lastIndex = 0;

            // Try to find distance
            match = distancePattern.exec(line);
            if (match && !data.distance) {
                data.distance = parseInt(match[1]);
                console.log('Found distance:', data.distance);
            }
            distancePattern.lastIndex = 0;
        }

        // Try to find workout time (usually first or largest time value)
        // Look for time patterns not associated with /500m
        const allText = lines.join(' ');
        let timeMatches = [];

        let match;
        const simpleTimePattern = /(\d{1,2}):(\d{2})(?:\.(\d))?/g;
        while ((match = simpleTimePattern.exec(allText)) !== null) {
            // Check if this is NOT a split (not followed by /500)
            const afterMatch = allText.substring(match.index + match[0].length, match.index + match[0].length + 10);
            if (!afterMatch.includes('/500') && !afterMatch.includes('500m') && !afterMatch.includes('ave')) {
                const mins = parseInt(match[1]);
                const secs = parseInt(match[2]);
                timeMatches.push(mins * 60 + secs);
            }
        }

        // Take the largest time as the workout time (usually total time)
        if (timeMatches.length > 0 && !data.timeSeconds) {
            data.timeSeconds = Math.max(...timeMatches);
            console.log('Found time:', data.timeSeconds);
        }

        // Look for standalone distance numbers
        for (const line of lines) {
            const trimmed = line.trim();
            if (standaloneDistancePattern.test(trimmed) && !data.distance) {
                const num = parseInt(trimmed);
                // Reasonable distance range (100m to 50000m)
                if (num >= 100 && num <= 50000) {
                    data.distance = num;
                    console.log('Found standalone distance:', data.distance);
                }
            }
        }

        return data;
    },

    /**
     * Create a canvas from video frame for processing
     * @param {HTMLVideoElement} video - Video element
     * @returns {HTMLCanvasElement}
     */
    captureFrame(video) {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0);

        // Apply some preprocessing to improve OCR
        this.preprocessImage(ctx, canvas.width, canvas.height);

        return canvas;
    },

    /**
     * Preprocess image for better LCD recognition
     * Optimized for Concept 2 PM3/PM5 green LCD displays
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     * @param {number} width - Image width
     * @param {number} height - Image height
     */
    preprocessImage(ctx, width, height) {
        const imageData = ctx.getImageData(0, 0, width, height);
        const data = imageData.data;

        // For LCD displays, the digits are typically darker than the background
        // Concept 2 has a green-ish LCD, so we look for dark pixels on light green background

        for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];

            // Calculate luminance (perceived brightness)
            const luminance = 0.299 * r + 0.587 * g + 0.114 * b;

            // Also check if it's a greenish pixel (LCD background)
            const isGreenish = g > r && g > b;

            // LCD digits are dark, background is lighter (often greenish)
            // Use adaptive threshold based on whether it looks like LCD background
            let threshold;
            if (isGreenish) {
                // For green LCD areas, use lower threshold to catch dark digits
                threshold = luminance < 120 ? 0 : 255;
            } else {
                // For other areas, standard threshold
                threshold = luminance < 100 ? 0 : 255;
            }

            // Invert so digits are black on white (better for OCR)
            data[i] = threshold;
            data[i + 1] = threshold;
            data[i + 2] = threshold;
        }

        ctx.putImageData(imageData, 0, 0);
    },

    /**
     * Process an uploaded image file
     * @param {File} file - Image file
     * @returns {Promise<Object>}
     */
    async processFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = async (e) => {
                const img = new Image();
                img.onload = async () => {
                    // Create canvas and preprocess
                    const canvas = document.createElement('canvas');
                    canvas.width = img.width;
                    canvas.height = img.height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0);
                    this.preprocessImage(ctx, canvas.width, canvas.height);

                    // Process with OCR
                    const result = await this.processImage(canvas);
                    resolve(result);
                };
                img.onerror = reject;
                img.src = e.target.result;
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    },

    /**
     * Terminate the worker when done
     */
    async terminate() {
        if (this.worker) {
            await this.worker.terminate();
            this.worker = null;
            this.isInitialized = false;
        }
    }
};
