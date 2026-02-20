/**
 * Stroke of Genius - Targets Module
 * Monthly targets and progression calculations
 *
 * Target Profile: Male, 43 years, 177cm, 80kg
 *
 * Rowing Benchmarks (500m split):
 * - Beginner: 2:30 - 2:20
 * - Intermediate: 2:15 - 2:05
 * - Advanced: 2:00 - 1:50
 * - Elite: < 1:45
 *
 * Monthly progression aims for steady improvement
 * without overreaching for a beginner.
 */

const TargetsManager = {
    // Default profile
    defaultProfile: {
        age: 43,
        height: 177,
        weight: 80
    },

    // Starting targets (Month 1)
    baseTargets: {
        distanceMeters: 8000,      // 8km total in first month (4 x 2000m sessions)
        splitSeconds: 150          // 2:30.0 per 500m
    },

    // Monthly progression rates
    progression: {
        distanceIncreasePercent: 15,   // 15% more distance each month
        splitDecreaseSeconds: 3         // 3 seconds faster per 500m each month
    },

    // Absolute limits (don't push beyond these)
    limits: {
        maxMonthlyDistanceMeters: 100000,  // 100km max per month
        minSplitSeconds: 105                // 1:45 is elite territory
    },

    /**
     * Calculate what month the user is in based on their first workout
     * @param {Array} allWorkouts - All workouts
     * @returns {number} - Month number (1-indexed)
     */
    calculateUserMonth(allWorkouts) {
        if (!allWorkouts || allWorkouts.length === 0) {
            return 1;
        }

        // Find earliest workout date
        const dates = allWorkouts.map(w => new Date(w.date));
        const earliest = new Date(Math.min(...dates));
        const now = new Date();

        // Calculate months between
        const monthsDiff = (now.getFullYear() - earliest.getFullYear()) * 12
            + (now.getMonth() - earliest.getMonth());

        return Math.max(1, monthsDiff + 1);
    },

    /**
     * Get targets for a specific month number
     * @param {number} monthNumber - Month number (1-indexed)
     * @returns {Object} - Targets for that month
     */
    getTargetsForMonth(monthNumber) {
        const month = Math.max(1, monthNumber);

        // Calculate distance target with progression
        let distanceTarget = this.baseTargets.distanceMeters *
            Math.pow(1 + this.progression.distanceIncreasePercent / 100, month - 1);
        distanceTarget = Math.min(distanceTarget, this.limits.maxMonthlyDistanceMeters);
        distanceTarget = Math.round(distanceTarget / 1000) * 1000; // Round to nearest 1000

        // Calculate split target with progression
        let splitTarget = this.baseTargets.splitSeconds -
            (this.progression.splitDecreaseSeconds * (month - 1));
        splitTarget = Math.max(splitTarget, this.limits.minSplitSeconds);

        return {
            monthNumber: month,
            distanceMeters: distanceTarget,
            splitSeconds: splitTarget,
            splitFormatted: this.formatSplit(splitTarget),
            description: this.getMonthDescription(month)
        };
    },

    /**
     * Get current month's targets
     * @param {Array} allWorkouts - All workouts to determine user month
     * @returns {Object} - Current targets
     */
    getCurrentTargets(allWorkouts) {
        const userMonth = this.calculateUserMonth(allWorkouts);
        return this.getTargetsForMonth(userMonth);
    },

    /**
     * Calculate progress towards current targets
     * @param {Array} monthWorkouts - This month's workouts
     * @param {Object} targets - Target values
     * @returns {Object} - Progress data
     */
    calculateProgress(monthWorkouts, targets) {
        if (!monthWorkouts || monthWorkouts.length === 0) {
            return {
                distanceProgress: 0,
                distanceCurrent: 0,
                distanceTarget: targets.distanceMeters,
                splitProgress: 0,
                splitCurrent: null,
                splitTarget: targets.splitSeconds,
                onTrack: false
            };
        }

        // Calculate totals
        const totalDistance = monthWorkouts.reduce((sum, w) => sum + (w.distance || 0), 0);

        // Calculate average split
        const splitsInSeconds = monthWorkouts
            .filter(w => w.splitSeconds)
            .map(w => w.splitSeconds);
        const avgSplit = splitsInSeconds.length > 0
            ? splitsInSeconds.reduce((a, b) => a + b, 0) / splitsInSeconds.length
            : null;

        // Distance progress (simple percentage)
        const distanceProgress = Math.min(100,
            Math.round((totalDistance / targets.distanceMeters) * 100));

        // Split progress (inverse - lower is better)
        // 0% = at or above starting split (2:30)
        // 100% = at or below target split
        let splitProgress = 0;
        if (avgSplit !== null) {
            const startingSplit = this.baseTargets.splitSeconds;
            const improvement = startingSplit - avgSplit;
            const targetImprovement = startingSplit - targets.splitSeconds;
            splitProgress = Math.min(100, Math.max(0,
                Math.round((improvement / targetImprovement) * 100)));
        }

        // Determine if on track
        const daysInMonth = new Date(new Date().getFullYear(),
            new Date().getMonth() + 1, 0).getDate();
        const dayOfMonth = new Date().getDate();
        const expectedDistanceProgress = (dayOfMonth / daysInMonth) * 100;
        const onTrack = distanceProgress >= expectedDistanceProgress * 0.8;

        return {
            distanceProgress,
            distanceCurrent: totalDistance,
            distanceTarget: targets.distanceMeters,
            splitProgress,
            splitCurrent: avgSplit,
            splitTarget: targets.splitSeconds,
            onTrack
        };
    },

    /**
     * Generate insights based on workout data
     * @param {Array} allWorkouts - All workouts
     * @param {Array} monthWorkouts - This month's workouts
     * @returns {Array} - Array of insight objects
     */
    generateInsights(allWorkouts, monthWorkouts) {
        const insights = [];

        if (!allWorkouts || allWorkouts.length === 0) {
            return [{
                type: 'neutral',
                text: 'Start your first workout to see insights!'
            }];
        }

        const stats = db.calculateStats(monthWorkouts);
        const allStats = db.calculateStats(allWorkouts);
        const targets = this.getCurrentTargets(allWorkouts);
        const progress = this.calculateProgress(monthWorkouts, targets);

        // Workout frequency insight
        if (monthWorkouts.length > 0) {
            const daysInMonth = new Date(new Date().getFullYear(),
                new Date().getMonth() + 1, 0).getDate();
            const dayOfMonth = new Date().getDate();
            const expectedWorkouts = Math.ceil((dayOfMonth / 7) * 3); // Aim for 3x/week

            if (monthWorkouts.length >= expectedWorkouts) {
                insights.push({
                    type: 'positive',
                    text: `Great consistency! ${monthWorkouts.length} sessions this month.`
                });
            } else {
                insights.push({
                    type: 'neutral',
                    text: `${monthWorkouts.length} sessions so far. Try to row 3-4 times per week.`
                });
            }
        }

        // Split improvement insight
        if (allWorkouts.length >= 3) {
            const recent = allWorkouts.slice(0, 3);
            const older = allWorkouts.slice(-3);

            const recentAvg = recent.reduce((s, w) => s + (w.splitSeconds || 0), 0) / recent.length;
            const olderAvg = older.reduce((s, w) => s + (w.splitSeconds || 0), 0) / older.length;

            if (recentAvg < olderAvg - 2) {
                insights.push({
                    type: 'positive',
                    text: `Your split is improving! ${this.formatSplit(olderAvg)} → ${this.formatSplit(recentAvg)}`
                });
            } else if (recentAvg > olderAvg + 2) {
                insights.push({
                    type: 'neutral',
                    text: 'Your recent splits are slower. Rest well and stay hydrated.'
                });
            }
        }

        // Personal best insight
        if (allStats.bestSplitSeconds) {
            const lastWorkout = allWorkouts[0];
            if (lastWorkout && lastWorkout.splitSeconds === allStats.bestSplitSeconds) {
                insights.push({
                    type: 'positive',
                    text: `New personal best split: ${this.formatSplit(allStats.bestSplitSeconds)}!`
                });
            }
        }

        // Distance target insight
        if (progress.distanceProgress >= 100) {
            insights.push({
                type: 'positive',
                text: `Monthly distance target achieved! ${this.formatDistance(progress.distanceCurrent)}m rowed.`
            });
        } else if (progress.distanceProgress >= 75) {
            const remaining = progress.distanceTarget - progress.distanceCurrent;
            insights.push({
                type: 'positive',
                text: `Almost there! ${this.formatDistance(remaining)}m to hit your monthly target.`
            });
        }

        // Ensure we have at least one insight
        if (insights.length === 0) {
            insights.push({
                type: 'neutral',
                text: 'Keep rowing consistently to unlock more insights.'
            });
        }

        return insights.slice(0, 4); // Max 4 insights
    },

    /**
     * Get milestones
     * @param {Array} allWorkouts - All workouts
     * @returns {Array} - Milestone objects
     */
    getMilestones(allWorkouts) {
        const stats = db.calculateStats(allWorkouts);

        const milestones = [
            {
                id: 'first_row',
                title: 'First Stroke',
                desc: 'Complete your first workout',
                achieved: allWorkouts.length >= 1
            },
            {
                id: 'five_sessions',
                title: 'Getting Started',
                desc: 'Complete 5 workouts',
                achieved: allWorkouts.length >= 5
            },
            {
                id: 'ten_sessions',
                title: 'Building Habit',
                desc: 'Complete 10 workouts',
                achieved: allWorkouts.length >= 10
            },
            {
                id: '10k_total',
                title: '10K Club',
                desc: 'Row 10,000 meters total',
                achieved: stats.totalDistance >= 10000
            },
            {
                id: '50k_total',
                title: 'Marathon Distance',
                desc: 'Row 50,000 meters total',
                achieved: stats.totalDistance >= 50000
            },
            {
                id: '100k_total',
                title: 'Century',
                desc: 'Row 100,000 meters total',
                achieved: stats.totalDistance >= 100000
            },
            {
                id: 'sub_220',
                title: 'Breaking 2:20',
                desc: 'Achieve a 2:20 split or better',
                achieved: stats.bestSplitSeconds && stats.bestSplitSeconds <= 140
            },
            {
                id: 'sub_210',
                title: 'Breaking 2:10',
                desc: 'Achieve a 2:10 split or better',
                achieved: stats.bestSplitSeconds && stats.bestSplitSeconds <= 130
            },
            {
                id: 'sub_200',
                title: 'Sub-2 Club',
                desc: 'Achieve a 2:00 split or better',
                achieved: stats.bestSplitSeconds && stats.bestSplitSeconds <= 120
            }
        ];

        return milestones;
    },

    /**
     * Get month description
     * @param {number} month - Month number
     * @returns {string}
     */
    getMonthDescription(month) {
        if (month <= 2) return 'Foundation Phase';
        if (month <= 4) return 'Building Endurance';
        if (month <= 6) return 'Increasing Intensity';
        if (month <= 9) return 'Performance Phase';
        return 'Maintenance & Excellence';
    },

    /**
     * Format split time from seconds
     * @param {number} seconds - Total seconds
     * @returns {string} - Formatted as m:ss.s
     */
    formatSplit(seconds) {
        if (seconds === null || seconds === undefined) return '--:--.-';
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        const wholeSecs = Math.floor(secs);
        const decimal = Math.round((secs - wholeSecs) * 10);
        return `${mins}:${wholeSecs.toString().padStart(2, '0')}.${decimal}`;
    },

    /**
     * Parse split string to seconds
     * @param {number} min - Minutes
     * @param {number} sec - Seconds
     * @param {number} dec - Decimal (tenths)
     * @returns {number} - Total seconds
     */
    parseSplit(min, sec, dec = 0) {
        return (parseInt(min) || 0) * 60 + (parseInt(sec) || 0) + (parseInt(dec) || 0) / 10;
    },

    /**
     * Format time from seconds
     * @param {number} seconds - Total seconds
     * @returns {string} - Formatted as m:ss or h:mm:ss
     */
    formatTime(seconds) {
        if (!seconds) return '0:00';
        const hours = Math.floor(seconds / 3600);
        const mins = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;

        if (hours > 0) {
            return `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        }
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    },

    /**
     * Parse time to seconds
     * @param {number} min - Minutes
     * @param {number} sec - Seconds
     * @returns {number} - Total seconds
     */
    parseTime(min, sec) {
        return (parseInt(min) || 0) * 60 + (parseInt(sec) || 0);
    },

    /**
     * Format distance with thousands separator
     * @param {number} meters - Distance in meters
     * @returns {string}
     */
    formatDistance(meters) {
        return meters.toLocaleString();
    }
};
