/**
 * Stroke of Genius - Main Application
 * Rowing progress tracker with OCR capture
 */

const App = {
    currentView: 'dashboard',
    cameraStream: null,
    allWorkouts: [],
    monthWorkouts: [],

    /**
     * Initialize the application
     */
    async init() {
        console.log('Initializing Stroke of Genius...');

        // Initialize database
        await db.init();

        // Load settings
        await this.loadSettings();

        // Initialize charts
        ChartsManager.init();

        // Load data
        await this.loadData();

        // Set up event listeners
        this.setupEventListeners();

        // Set today's date as default
        document.getElementById('entryDate').valueAsDate = new Date();

        // Register service worker
        this.registerServiceWorker();

        console.log('App initialized');
    },

    /**
     * Load user settings
     */
    async loadSettings() {
        const age = await db.getSetting('age', 43);
        const height = await db.getSetting('height', 177);
        const weight = await db.getSetting('weight', 80);

        document.getElementById('settingsAge').value = age;
        document.getElementById('settingsHeight').value = height;
        document.getElementById('settingsWeight').value = weight;

        // Update profile display
        TargetsManager.defaultProfile = { age, height, weight };
    },

    /**
     * Load workout data
     */
    async loadData() {
        this.allWorkouts = await db.getAllWorkouts();
        this.monthWorkouts = await db.getWorkoutsThisMonth();

        this.updateDashboard();
        this.updateHistory();
        this.updateTargets();
    },

    /**
     * Set up all event listeners
     */
    setupEventListeners() {
        // Navigation
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.switchView(btn.dataset.view);
            });
        });

        // Settings modal
        document.getElementById('settingsBtn').addEventListener('click', () => {
            this.openModal('settingsModal');
        });
        document.getElementById('closeSettingsBtn').addEventListener('click', () => {
            this.closeModal('settingsModal');
        });
        document.getElementById('saveSettingsBtn').addEventListener('click', () => {
            this.saveSettings();
        });

        // Data management
        document.getElementById('exportDataBtn').addEventListener('click', () => {
            this.exportData();
        });
        document.getElementById('importDataBtn').addEventListener('click', () => {
            document.getElementById('importFileInput').click();
        });
        document.getElementById('importFileInput').addEventListener('change', (e) => {
            this.importData(e.target.files[0]);
        });
        document.getElementById('resetDataBtn').addEventListener('click', () => {
            this.resetData();
        });

        // Camera controls
        document.getElementById('startCameraBtn').addEventListener('click', () => {
            this.startCamera();
        });
        document.getElementById('captureBtn').addEventListener('click', () => {
            this.capturePhoto();
        });

        // Manual entry
        document.getElementById('manualEntryBtn').addEventListener('click', () => {
            this.showManualEntry();
        });
        document.getElementById('cancelEntryBtn').addEventListener('click', () => {
            this.cancelEntry();
        });
        document.getElementById('saveEntryBtn').addEventListener('click', () => {
            this.saveEntry();
        });

        // Edit modal
        document.getElementById('closeEditBtn').addEventListener('click', () => {
            this.closeModal('editModal');
        });
        document.getElementById('saveEditBtn').addEventListener('click', () => {
            this.saveEdit();
        });
        document.getElementById('deleteWorkoutBtn').addEventListener('click', () => {
            this.deleteWorkout();
        });

        // History filter
        document.getElementById('historyFilter').addEventListener('change', (e) => {
            this.filterHistory(e.target.value);
        });

        // Close modals on backdrop click
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    this.closeModal(modal.id);
                }
            });
        });
    },

    /**
     * Switch between views
     * @param {string} viewName - View to switch to
     */
    switchView(viewName) {
        // Update nav buttons
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.view === viewName);
        });

        // Update views
        document.querySelectorAll('.view').forEach(view => {
            view.classList.toggle('active', view.id === `${viewName}View`);
        });

        this.currentView = viewName;

        // Stop camera if leaving capture view
        if (viewName !== 'capture' && this.cameraStream) {
            this.stopCamera();
        }

        // Update charts when switching views
        if (viewName === 'dashboard') {
            ChartsManager.updateSplitChart(this.allWorkouts);
        } else if (viewName === 'targets') {
            ChartsManager.updateProgressionChart(this.allWorkouts);
        }
    },

    /**
     * Update dashboard view
     */
    updateDashboard() {
        const stats = db.calculateStats(this.monthWorkouts);
        const targets = TargetsManager.getCurrentTargets(this.allWorkouts);
        const progress = TargetsManager.calculateProgress(this.monthWorkouts, targets);

        // Update summary stats
        document.getElementById('monthSessions').textContent = stats.count;
        document.getElementById('monthDistance').textContent =
            TargetsManager.formatDistance(stats.totalDistance);
        document.getElementById('monthTime').textContent =
            TargetsManager.formatTime(stats.totalTimeSeconds);

        // Update target progress
        document.getElementById('distanceProgress').textContent = `${progress.distanceProgress}%`;
        document.getElementById('distanceBar').style.width = `${progress.distanceProgress}%`;
        document.getElementById('distanceDetail').textContent =
            `${TargetsManager.formatDistance(progress.distanceCurrent)} / ${TargetsManager.formatDistance(progress.distanceTarget)}m`;

        const splitStatus = progress.splitCurrent
            ? (progress.splitCurrent <= progress.splitTarget ? 'On Target' : 'Keep Going')
            : '--';
        document.getElementById('splitStatus').textContent = splitStatus;
        document.getElementById('splitBar').style.width = `${progress.splitProgress}%`;
        document.getElementById('splitDetail').textContent =
            `Current: ${TargetsManager.formatSplit(progress.splitCurrent)} / Target: ${TargetsManager.formatSplit(progress.splitTarget)}`;

        // Update last session
        this.updateLastSession();

        // Update insights
        this.updateInsights();

        // Update chart
        ChartsManager.updateSplitChart(this.allWorkouts);
    },

    /**
     * Update last session display
     */
    updateLastSession() {
        const container = document.getElementById('lastSession');

        if (this.allWorkouts.length === 0) {
            container.innerHTML = '<p class="no-data">No sessions recorded yet</p>';
            return;
        }

        const last = this.allWorkouts[0];
        const date = new Date(last.date);
        const formattedDate = date.toLocaleDateString('en-GB', {
            weekday: 'short',
            day: 'numeric',
            month: 'short'
        });

        container.innerHTML = `
            <div class="session-date">${formattedDate}</div>
            <div class="session-stats">
                <div class="session-stat">
                    <span class="label">Time</span>
                    <span class="value">${TargetsManager.formatTime(last.timeSeconds)}</span>
                </div>
                <div class="session-stat">
                    <span class="label">Distance</span>
                    <span class="value">${TargetsManager.formatDistance(last.distance || 0)}m</span>
                </div>
                <div class="session-stat">
                    <span class="label">Avg Split</span>
                    <span class="value">${TargetsManager.formatSplit(last.splitSeconds)}</span>
                </div>
                <div class="session-stat">
                    <span class="label">SPM</span>
                    <span class="value">${last.spm || '--'}</span>
                </div>
            </div>
        `;
    },

    /**
     * Update insights display
     */
    updateInsights() {
        const container = document.getElementById('insights');
        const insights = TargetsManager.generateInsights(this.allWorkouts, this.monthWorkouts);

        if (insights.length === 0) {
            container.innerHTML = '<p class="no-data">Complete a few sessions to see insights</p>';
            return;
        }

        container.innerHTML = insights.map(insight => `
            <div class="insight-item ${insight.type}">
                ${insight.text}
            </div>
        `).join('');
    },

    /**
     * Update history view
     */
    updateHistory() {
        this.filterHistory(document.getElementById('historyFilter').value);
    },

    /**
     * Filter history by time range
     * @param {string} filter - Filter value
     */
    async filterHistory(filter) {
        let workouts;

        switch (filter) {
            case 'week':
                workouts = await db.getWorkoutsThisWeek();
                break;
            case 'month':
                workouts = this.monthWorkouts;
                break;
            default:
                workouts = this.allWorkouts;
        }

        this.renderHistory(workouts);
    },

    /**
     * Render history list
     * @param {Array} workouts - Workouts to display
     */
    renderHistory(workouts) {
        const container = document.getElementById('historyList');

        if (!workouts || workouts.length === 0) {
            container.innerHTML = '<p class="no-data">No workouts recorded yet</p>';
            return;
        }

        container.innerHTML = workouts.map(w => {
            const date = new Date(w.date);
            const formattedDate = date.toLocaleDateString('en-GB', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric'
            });

            return `
                <div class="history-item" data-id="${w.id}">
                    <div class="history-item-main">
                        <div class="history-item-date">${formattedDate}</div>
                        <div class="history-item-stats">
                            <span>${TargetsManager.formatTime(w.timeSeconds)}</span>
                            <span>${TargetsManager.formatDistance(w.distance || 0)}m</span>
                            ${w.spm ? `<span>${w.spm} spm</span>` : ''}
                        </div>
                    </div>
                    <div class="history-item-split">
                        <div class="split-value">${TargetsManager.formatSplit(w.splitSeconds)}</div>
                        <div class="split-label">/500m</div>
                    </div>
                </div>
            `;
        }).join('');

        // Add click handlers
        container.querySelectorAll('.history-item').forEach(item => {
            item.addEventListener('click', () => {
                this.openEditModal(parseInt(item.dataset.id));
            });
        });
    },

    /**
     * Update targets view
     */
    updateTargets() {
        const targets = TargetsManager.getCurrentTargets(this.allWorkouts);

        // Update current targets display
        document.getElementById('targetDistance').textContent =
            `${TargetsManager.formatDistance(targets.distanceMeters)}m`;
        document.getElementById('targetSplit').textContent =
            targets.splitFormatted;

        // Update milestones
        this.updateMilestones();

        // Update chart
        ChartsManager.updateProgressionChart(this.allWorkouts);
    },

    /**
     * Update milestones display
     */
    updateMilestones() {
        const container = document.getElementById('milestones');
        const milestones = TargetsManager.getMilestones(this.allWorkouts);

        container.innerHTML = milestones.map(m => `
            <div class="milestone-item ${m.achieved ? 'achieved' : 'pending'}">
                <div class="milestone-icon">
                    ${m.achieved ? '&#10003;' : '&#9675;'}
                </div>
                <div class="milestone-info">
                    <div class="milestone-title">${m.title}</div>
                    <div class="milestone-desc">${m.desc}</div>
                </div>
            </div>
        `).join('');
    },

    /**
     * Start camera for capture
     */
    async startCamera() {
        try {
            this.cameraStream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: 'environment',
                    width: { ideal: 1280 },
                    height: { ideal: 720 }
                }
            });

            const video = document.getElementById('cameraPreview');
            video.srcObject = this.cameraStream;

            document.getElementById('cameraContainer').classList.remove('hidden');
            document.getElementById('startCameraBtn').classList.add('hidden');
            document.getElementById('manualEntryBtn').classList.add('hidden');
            document.querySelector('.divider').classList.add('hidden');

        } catch (error) {
            console.error('Failed to start camera:', error);
            this.showToast('Could not access camera. Please try manual entry.', 'error');
        }
    },

    /**
     * Stop camera
     */
    stopCamera() {
        if (this.cameraStream) {
            this.cameraStream.getTracks().forEach(track => track.stop());
            this.cameraStream = null;
        }

        const video = document.getElementById('cameraPreview');
        video.srcObject = null;

        document.getElementById('cameraContainer').classList.add('hidden');
        document.getElementById('startCameraBtn').classList.remove('hidden');
        document.getElementById('manualEntryBtn').classList.remove('hidden');
        document.querySelector('.divider').classList.remove('hidden');
    },

    /**
     * Capture photo and process with OCR
     */
    async capturePhoto() {
        const video = document.getElementById('cameraPreview');

        // Show processing state
        this.stopCamera();
        document.getElementById('processingState').classList.remove('hidden');
        document.getElementById('startCameraBtn').classList.add('hidden');

        try {
            // Capture frame
            const canvas = OCRManager.captureFrame(video);

            // Process with OCR
            const result = await OCRManager.processImage(canvas);

            document.getElementById('processingState').classList.add('hidden');

            if (result.success && result.data) {
                this.populateEntryForm(result.data, false);
                if (result.rawText) {
                    console.log('OCR succeeded. Raw text:', result.rawText);
                }
            } else {
                // Show what OCR captured for debugging
                const debugMsg = result.rawText
                    ? `OCR read: "${result.rawText.substring(0, 100).replace(/\n/g, ' ')}..." but couldn't parse values.`
                    : 'Could not read display.';
                console.log('OCR Debug:', result);
                this.showToast(debugMsg + ' Please enter manually.', 'error');
                this.showManualEntry();
            }

        } catch (error) {
            console.error('OCR failed:', error);
            document.getElementById('processingState').classList.add('hidden');
            this.showToast('Processing failed. Please enter manually.', 'error');
            this.showManualEntry();
        }
    },

    /**
     * Show manual entry form
     */
    showManualEntry() {
        document.getElementById('entryFormTitle').textContent = 'Enter Workout Data';
        document.getElementById('entryFormSubtitle').textContent = 'Enter your workout details:';
        document.getElementById('entryForm').classList.remove('hidden');
        document.getElementById('startCameraBtn').classList.add('hidden');
        document.getElementById('manualEntryBtn').classList.add('hidden');
        document.querySelector('.divider').classList.add('hidden');

        // Clear form
        document.getElementById('entryDate').valueAsDate = new Date();
        document.getElementById('entryTimeMin').value = '';
        document.getElementById('entryTimeSec').value = '';
        document.getElementById('entryDistance').value = '';
        document.getElementById('entrySplitMin').value = '';
        document.getElementById('entrySplitSec').value = '';
        document.getElementById('entrySplitDec').value = '';
        document.getElementById('entrySPM').value = '';
        document.getElementById('entryNotes').value = '';
    },

    /**
     * Populate entry form with OCR data
     * @param {Object} data - OCR extracted data
     * @param {boolean} isManual - Whether this is manual entry
     */
    populateEntryForm(data, isManual) {
        document.getElementById('entryFormTitle').textContent =
            isManual ? 'Enter Workout Data' : 'Confirm Workout Data';
        document.getElementById('entryFormSubtitle').textContent =
            isManual ? 'Enter your workout details:' : 'Please verify the extracted data:';

        document.getElementById('entryForm').classList.remove('hidden');
        document.getElementById('startCameraBtn').classList.add('hidden');
        document.getElementById('manualEntryBtn').classList.add('hidden');
        document.querySelector('.divider').classList.add('hidden');

        // Set today's date
        document.getElementById('entryDate').valueAsDate = new Date();

        // Populate time
        if (data.timeSeconds) {
            const mins = Math.floor(data.timeSeconds / 60);
            const secs = data.timeSeconds % 60;
            document.getElementById('entryTimeMin').value = mins;
            document.getElementById('entryTimeSec').value = secs;
        }

        // Populate distance
        if (data.distance) {
            document.getElementById('entryDistance').value = data.distance;
        }

        // Populate split
        if (data.splitSeconds) {
            const mins = Math.floor(data.splitSeconds / 60);
            const secs = Math.floor(data.splitSeconds % 60);
            const dec = Math.round((data.splitSeconds % 1) * 10);
            document.getElementById('entrySplitMin').value = mins;
            document.getElementById('entrySplitSec').value = secs;
            document.getElementById('entrySplitDec').value = dec;
        }

        // Populate SPM
        if (data.spm) {
            document.getElementById('entrySPM').value = data.spm;
        }
    },

    /**
     * Cancel entry and return to capture
     */
    cancelEntry() {
        document.getElementById('entryForm').classList.add('hidden');
        document.getElementById('processingState').classList.add('hidden');
        document.getElementById('startCameraBtn').classList.remove('hidden');
        document.getElementById('manualEntryBtn').classList.remove('hidden');
        document.querySelector('.divider').classList.remove('hidden');
    },

    /**
     * Save new workout entry
     */
    async saveEntry() {
        // Validate form
        const date = document.getElementById('entryDate').value;
        const timeMin = parseInt(document.getElementById('entryTimeMin').value) || 0;
        const timeSec = parseInt(document.getElementById('entryTimeSec').value) || 0;
        const distance = parseInt(document.getElementById('entryDistance').value) || 0;
        const splitMin = parseInt(document.getElementById('entrySplitMin').value) || 0;
        const splitSec = parseInt(document.getElementById('entrySplitSec').value) || 0;
        const splitDec = parseInt(document.getElementById('entrySplitDec').value) || 0;
        const spm = parseInt(document.getElementById('entrySPM').value) || null;
        const notes = document.getElementById('entryNotes').value.trim();

        if (!date) {
            this.showToast('Please enter a date', 'error');
            return;
        }

        if (timeMin === 0 && timeSec === 0) {
            this.showToast('Please enter workout time', 'error');
            return;
        }

        if (splitMin === 0 && splitSec === 0) {
            this.showToast('Please enter average split', 'error');
            return;
        }

        const workout = {
            date,
            timeSeconds: TargetsManager.parseTime(timeMin, timeSec),
            distance,
            splitSeconds: TargetsManager.parseSplit(splitMin, splitSec, splitDec),
            spm,
            notes
        };

        try {
            await db.addWorkout(workout);
            this.showToast('Workout saved!', 'success');

            // Reset and reload
            this.cancelEntry();
            await this.loadData();

            // Switch to dashboard
            this.switchView('dashboard');

        } catch (error) {
            console.error('Failed to save workout:', error);
            this.showToast('Failed to save workout', 'error');
        }
    },

    /**
     * Open edit modal for a workout
     * @param {number} id - Workout ID
     */
    async openEditModal(id) {
        const workout = await db.getWorkout(id);
        if (!workout) return;

        document.getElementById('editWorkoutId').value = id;
        document.getElementById('editDate').value = workout.date;

        const timeMin = Math.floor(workout.timeSeconds / 60);
        const timeSec = workout.timeSeconds % 60;
        document.getElementById('editTimeMin').value = timeMin;
        document.getElementById('editTimeSec').value = timeSec;

        document.getElementById('editDistance').value = workout.distance || '';

        const splitMin = Math.floor(workout.splitSeconds / 60);
        const splitSec = Math.floor(workout.splitSeconds % 60);
        const splitDec = Math.round((workout.splitSeconds % 1) * 10);
        document.getElementById('editSplitMin').value = splitMin;
        document.getElementById('editSplitSec').value = splitSec;
        document.getElementById('editSplitDec').value = splitDec;

        document.getElementById('editSPM').value = workout.spm || '';
        document.getElementById('editNotes').value = workout.notes || '';

        this.openModal('editModal');
    },

    /**
     * Save edited workout
     */
    async saveEdit() {
        const id = parseInt(document.getElementById('editWorkoutId').value);
        const workout = await db.getWorkout(id);

        if (!workout) return;

        workout.date = document.getElementById('editDate').value;
        workout.timeSeconds = TargetsManager.parseTime(
            document.getElementById('editTimeMin').value,
            document.getElementById('editTimeSec').value
        );
        workout.distance = parseInt(document.getElementById('editDistance').value) || 0;
        workout.splitSeconds = TargetsManager.parseSplit(
            document.getElementById('editSplitMin').value,
            document.getElementById('editSplitSec').value,
            document.getElementById('editSplitDec').value
        );
        workout.spm = parseInt(document.getElementById('editSPM').value) || null;
        workout.notes = document.getElementById('editNotes').value.trim();

        try {
            await db.updateWorkout(workout);
            this.showToast('Workout updated!', 'success');
            this.closeModal('editModal');
            await this.loadData();
        } catch (error) {
            console.error('Failed to update workout:', error);
            this.showToast('Failed to update workout', 'error');
        }
    },

    /**
     * Delete workout
     */
    async deleteWorkout() {
        if (!confirm('Are you sure you want to delete this workout?')) return;

        const id = parseInt(document.getElementById('editWorkoutId').value);

        try {
            await db.deleteWorkout(id);
            this.showToast('Workout deleted', 'success');
            this.closeModal('editModal');
            await this.loadData();
        } catch (error) {
            console.error('Failed to delete workout:', error);
            this.showToast('Failed to delete workout', 'error');
        }
    },

    /**
     * Save settings
     */
    async saveSettings() {
        const age = parseInt(document.getElementById('settingsAge').value);
        const height = parseInt(document.getElementById('settingsHeight').value);
        const weight = parseInt(document.getElementById('settingsWeight').value);

        await db.saveSetting('age', age);
        await db.saveSetting('height', height);
        await db.saveSetting('weight', weight);

        TargetsManager.defaultProfile = { age, height, weight };

        this.showToast('Settings saved!', 'success');
        this.closeModal('settingsModal');

        // Update profile display
        document.querySelector('.profile-stat:nth-child(1) .value').textContent = age;
        document.querySelector('.profile-stat:nth-child(2) .value').textContent = `${height}cm`;
        document.querySelector('.profile-stat:nth-child(3) .value').textContent = `${weight}kg`;
    },

    /**
     * Export data as JSON
     */
    async exportData() {
        try {
            const data = await db.exportData();
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);

            const a = document.createElement('a');
            a.href = url;
            a.download = `stroke-of-genius-export-${new Date().toISOString().split('T')[0]}.json`;
            a.click();

            URL.revokeObjectURL(url);
            this.showToast('Data exported!', 'success');
        } catch (error) {
            console.error('Export failed:', error);
            this.showToast('Export failed', 'error');
        }
    },

    /**
     * Import data from JSON file
     * @param {File} file - JSON file
     */
    async importData(file) {
        if (!file) return;

        try {
            const text = await file.text();
            const data = JSON.parse(text);

            if (!confirm(`Import ${data.workouts?.length || 0} workouts? This will replace existing data.`)) {
                return;
            }

            await db.importData(data);
            await this.loadData();

            this.showToast('Data imported!', 'success');
        } catch (error) {
            console.error('Import failed:', error);
            this.showToast('Import failed. Invalid file format.', 'error');
        }

        // Reset file input
        document.getElementById('importFileInput').value = '';
    },

    /**
     * Reset all data
     */
    async resetData() {
        if (!confirm('Are you sure you want to delete ALL workout data? This cannot be undone.')) {
            return;
        }

        if (!confirm('Really delete everything?')) {
            return;
        }

        try {
            await db.deleteAllWorkouts();
            await this.loadData();
            this.showToast('All data reset', 'success');
            this.closeModal('settingsModal');
        } catch (error) {
            console.error('Reset failed:', error);
            this.showToast('Reset failed', 'error');
        }
    },

    /**
     * Open a modal
     * @param {string} modalId - Modal element ID
     */
    openModal(modalId) {
        document.getElementById(modalId).classList.remove('hidden');
    },

    /**
     * Close a modal
     * @param {string} modalId - Modal element ID
     */
    closeModal(modalId) {
        document.getElementById(modalId).classList.add('hidden');
    },

    /**
     * Show toast notification
     * @param {string} message - Toast message
     * @param {string} type - Toast type (success, error, or default)
     */
    showToast(message, type = '') {
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;

        container.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('hiding');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    /**
     * Register service worker for PWA
     */
    async registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            try {
                const registration = await navigator.serviceWorker.register('service-worker.js');
                console.log('Service Worker registered:', registration.scope);
            } catch (error) {
                console.log('Service Worker registration failed:', error);
            }
        }
    }
};

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    App.init();
});
