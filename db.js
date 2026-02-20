/**
 * Stroke of Genius - Database Module
 * IndexedDB operations for local storage
 */

const DB_NAME = 'StrokeOfGeniusDB';
const DB_VERSION = 1;
const WORKOUTS_STORE = 'workouts';
const SETTINGS_STORE = 'settings';

class Database {
    constructor() {
        this.db = null;
        this.isReady = false;
    }

    /**
     * Initialize the database
     */
    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = () => {
                console.error('Failed to open database:', request.error);
                reject(request.error);
            };

            request.onsuccess = () => {
                this.db = request.result;
                this.isReady = true;
                console.log('Database initialized');
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;

                // Create workouts store
                if (!db.objectStoreNames.contains(WORKOUTS_STORE)) {
                    const workoutsStore = db.createObjectStore(WORKOUTS_STORE, {
                        keyPath: 'id',
                        autoIncrement: true
                    });
                    workoutsStore.createIndex('date', 'date', { unique: false });
                    workoutsStore.createIndex('month', 'month', { unique: false });
                }

                // Create settings store
                if (!db.objectStoreNames.contains(SETTINGS_STORE)) {
                    db.createObjectStore(SETTINGS_STORE, { keyPath: 'key' });
                }
            };
        });
    }

    /**
     * Add a workout
     * @param {Object} workout - Workout data
     * @returns {Promise<number>} - The new workout ID
     */
    async addWorkout(workout) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([WORKOUTS_STORE], 'readwrite');
            const store = transaction.objectStore(WORKOUTS_STORE);

            // Add timestamp and month for indexing
            const workoutData = {
                ...workout,
                createdAt: Date.now(),
                month: this.getMonthKey(workout.date)
            };

            const request = store.add(workoutData);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Update a workout
     * @param {Object} workout - Workout data with id
     * @returns {Promise<void>}
     */
    async updateWorkout(workout) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([WORKOUTS_STORE], 'readwrite');
            const store = transaction.objectStore(WORKOUTS_STORE);

            // Ensure month is updated
            const workoutData = {
                ...workout,
                updatedAt: Date.now(),
                month: this.getMonthKey(workout.date)
            };

            const request = store.put(workoutData);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Delete a workout
     * @param {number} id - Workout ID
     * @returns {Promise<void>}
     */
    async deleteWorkout(id) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([WORKOUTS_STORE], 'readwrite');
            const store = transaction.objectStore(WORKOUTS_STORE);

            const request = store.delete(id);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Get a workout by ID
     * @param {number} id - Workout ID
     * @returns {Promise<Object>}
     */
    async getWorkout(id) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([WORKOUTS_STORE], 'readonly');
            const store = transaction.objectStore(WORKOUTS_STORE);

            const request = store.get(id);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Get all workouts
     * @returns {Promise<Array>}
     */
    async getAllWorkouts() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([WORKOUTS_STORE], 'readonly');
            const store = transaction.objectStore(WORKOUTS_STORE);

            const request = store.getAll();

            request.onsuccess = () => {
                // Sort by date descending (most recent first)
                const workouts = request.result.sort((a, b) =>
                    new Date(b.date) - new Date(a.date)
                );
                resolve(workouts);
            };
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Get workouts for a specific month
     * @param {string} monthKey - Month key in format 'YYYY-MM'
     * @returns {Promise<Array>}
     */
    async getWorkoutsByMonth(monthKey) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([WORKOUTS_STORE], 'readonly');
            const store = transaction.objectStore(WORKOUTS_STORE);
            const index = store.index('month');

            const request = index.getAll(monthKey);

            request.onsuccess = () => {
                const workouts = request.result.sort((a, b) =>
                    new Date(b.date) - new Date(a.date)
                );
                resolve(workouts);
            };
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Get workouts for current week
     * @returns {Promise<Array>}
     */
    async getWorkoutsThisWeek() {
        const workouts = await this.getAllWorkouts();
        const now = new Date();
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay());
        startOfWeek.setHours(0, 0, 0, 0);

        return workouts.filter(w => new Date(w.date) >= startOfWeek);
    }

    /**
     * Get workouts for current month
     * @returns {Promise<Array>}
     */
    async getWorkoutsThisMonth() {
        const monthKey = this.getMonthKey(new Date().toISOString().split('T')[0]);
        return this.getWorkoutsByMonth(monthKey);
    }

    /**
     * Delete all workouts
     * @returns {Promise<void>}
     */
    async deleteAllWorkouts() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([WORKOUTS_STORE], 'readwrite');
            const store = transaction.objectStore(WORKOUTS_STORE);

            const request = store.clear();

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Get a setting value
     * @param {string} key - Setting key
     * @param {*} defaultValue - Default value if not found
     * @returns {Promise<*>}
     */
    async getSetting(key, defaultValue = null) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([SETTINGS_STORE], 'readonly');
            const store = transaction.objectStore(SETTINGS_STORE);

            const request = store.get(key);

            request.onsuccess = () => {
                resolve(request.result ? request.result.value : defaultValue);
            };
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Save a setting
     * @param {string} key - Setting key
     * @param {*} value - Setting value
     * @returns {Promise<void>}
     */
    async saveSetting(key, value) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([SETTINGS_STORE], 'readwrite');
            const store = transaction.objectStore(SETTINGS_STORE);

            const request = store.put({ key, value });

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Export all data
     * @returns {Promise<Object>}
     */
    async exportData() {
        const workouts = await this.getAllWorkouts();
        const settings = await this.getAllSettings();

        return {
            version: DB_VERSION,
            exportedAt: new Date().toISOString(),
            workouts,
            settings
        };
    }

    /**
     * Get all settings
     * @returns {Promise<Object>}
     */
    async getAllSettings() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([SETTINGS_STORE], 'readonly');
            const store = transaction.objectStore(SETTINGS_STORE);

            const request = store.getAll();

            request.onsuccess = () => {
                const settings = {};
                request.result.forEach(item => {
                    settings[item.key] = item.value;
                });
                resolve(settings);
            };
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * Import data
     * @param {Object} data - Data to import
     * @returns {Promise<void>}
     */
    async importData(data) {
        // Clear existing data
        await this.deleteAllWorkouts();

        // Import workouts
        if (data.workouts && Array.isArray(data.workouts)) {
            for (const workout of data.workouts) {
                // Remove the old ID so new ones are generated
                const { id, ...workoutData } = workout;
                await this.addWorkout(workoutData);
            }
        }

        // Import settings
        if (data.settings && typeof data.settings === 'object') {
            for (const [key, value] of Object.entries(data.settings)) {
                await this.saveSetting(key, value);
            }
        }
    }

    /**
     * Get month key from date string
     * @param {string} dateStr - Date string (YYYY-MM-DD)
     * @returns {string} - Month key (YYYY-MM)
     */
    getMonthKey(dateStr) {
        return dateStr.substring(0, 7);
    }

    /**
     * Get statistics for a set of workouts
     * @param {Array} workouts - Array of workout objects
     * @returns {Object} - Statistics
     */
    calculateStats(workouts) {
        if (!workouts || workouts.length === 0) {
            return {
                count: 0,
                totalDistance: 0,
                totalTimeSeconds: 0,
                avgSplitSeconds: null,
                avgSPM: null,
                bestSplitSeconds: null
            };
        }

        const totalDistance = workouts.reduce((sum, w) => sum + (w.distance || 0), 0);
        const totalTimeSeconds = workouts.reduce((sum, w) => sum + (w.timeSeconds || 0), 0);

        const splitsInSeconds = workouts
            .filter(w => w.splitSeconds)
            .map(w => w.splitSeconds);

        const spms = workouts
            .filter(w => w.spm)
            .map(w => w.spm);

        return {
            count: workouts.length,
            totalDistance,
            totalTimeSeconds,
            avgSplitSeconds: splitsInSeconds.length > 0
                ? splitsInSeconds.reduce((a, b) => a + b, 0) / splitsInSeconds.length
                : null,
            avgSPM: spms.length > 0
                ? Math.round(spms.reduce((a, b) => a + b, 0) / spms.length)
                : null,
            bestSplitSeconds: splitsInSeconds.length > 0
                ? Math.min(...splitsInSeconds)
                : null
        };
    }
}

// Create global instance
const db = new Database();
