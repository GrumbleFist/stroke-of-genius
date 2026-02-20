/**
 * Stroke of Genius - Charts Module
 * Chart.js visualizations for rowing progress
 */

const ChartsManager = {
    splitChart: null,
    progressionChart: null,

    // Chart colors matching the app theme
    colors: {
        lakeDeep: '#4A90A4',
        lakeLight: '#7DB8C9',
        lakePale: '#B5D8E3',
        reedGreen: '#7BA17B',
        reedLight: '#9CBD9C',
        cream: '#F5F1E8',
        slateDark: '#2C3E50',
        slateMid: '#5D6D7E',
        slateLight: '#85929E',
        white: '#FFFFFF'
    },

    /**
     * Initialize all charts
     */
    init() {
        // Set global Chart.js defaults
        Chart.defaults.font.family = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        Chart.defaults.color = this.colors.slateMid;
    },

    /**
     * Update the split trend chart on dashboard
     * @param {Array} workouts - Recent workouts (most recent first)
     */
    updateSplitChart(workouts) {
        const ctx = document.getElementById('splitChart');
        if (!ctx) return;

        // Get last 10 workouts with split data, reversed for chronological order
        const validWorkouts = workouts
            .filter(w => w.splitSeconds)
            .slice(0, 10)
            .reverse();

        if (validWorkouts.length === 0) {
            // Show empty state
            if (this.splitChart) {
                this.splitChart.destroy();
                this.splitChart = null;
            }
            return;
        }

        const labels = validWorkouts.map(w => this.formatDateShort(w.date));
        const data = validWorkouts.map(w => w.splitSeconds);

        // Calculate target line
        const targets = TargetsManager.getCurrentTargets(workouts);
        const targetLine = Array(validWorkouts.length).fill(targets.splitSeconds);

        const chartData = {
            labels,
            datasets: [
                {
                    label: 'Your Split',
                    data,
                    borderColor: this.colors.lakeDeep,
                    backgroundColor: this.colors.lakePale + '40',
                    fill: true,
                    tension: 0.3,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    pointBackgroundColor: this.colors.lakeDeep
                },
                {
                    label: 'Target',
                    data: targetLine,
                    borderColor: this.colors.reedGreen,
                    borderDash: [5, 5],
                    pointRadius: 0,
                    fill: false
                }
            ]
        };

        const options = {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                intersect: false,
                mode: 'index'
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'top',
                    labels: {
                        boxWidth: 12,
                        padding: 15,
                        font: { size: 11 }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: (context) => {
                            const value = context.raw;
                            return `${context.dataset.label}: ${TargetsManager.formatSplit(value)}`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    reverse: true, // Lower split is better
                    min: Math.floor(Math.min(...data, targets.splitSeconds) - 10),
                    max: Math.ceil(Math.max(...data) + 5),
                    ticks: {
                        callback: (value) => TargetsManager.formatSplit(value),
                        stepSize: 10
                    },
                    grid: {
                        color: this.colors.cream
                    }
                },
                x: {
                    grid: {
                        display: false
                    }
                }
            }
        };

        if (this.splitChart) {
            this.splitChart.data = chartData;
            this.splitChart.options = options;
            this.splitChart.update();
        } else {
            this.splitChart = new Chart(ctx, {
                type: 'line',
                data: chartData,
                options
            });
        }
    },

    /**
     * Update the progression chart on targets page
     * @param {Array} workouts - All workouts
     */
    updateProgressionChart(workouts) {
        const ctx = document.getElementById('progressionChart');
        if (!ctx) return;

        if (!workouts || workouts.length < 2) {
            if (this.progressionChart) {
                this.progressionChart.destroy();
                this.progressionChart = null;
            }
            return;
        }

        // Group workouts by month and calculate averages
        const monthlyData = this.groupByMonth(workouts);
        const months = Object.keys(monthlyData).sort();

        const splitData = months.map(month => {
            const splits = monthlyData[month]
                .filter(w => w.splitSeconds)
                .map(w => w.splitSeconds);
            return splits.length > 0
                ? splits.reduce((a, b) => a + b, 0) / splits.length
                : null;
        });

        const distanceData = months.map(month => {
            return monthlyData[month].reduce((sum, w) => sum + (w.distance || 0), 0);
        });

        // Generate target progression
        const userMonth = TargetsManager.calculateUserMonth(workouts);
        const targetSplits = months.map((_, i) => {
            const monthNum = userMonth - (months.length - 1 - i);
            return TargetsManager.getTargetsForMonth(Math.max(1, monthNum)).splitSeconds;
        });

        const chartData = {
            labels: months.map(m => this.formatMonthLabel(m)),
            datasets: [
                {
                    label: 'Avg Split',
                    data: splitData,
                    borderColor: this.colors.lakeDeep,
                    backgroundColor: this.colors.lakeDeep,
                    yAxisID: 'y',
                    tension: 0.3,
                    pointRadius: 5
                },
                {
                    label: 'Target Split',
                    data: targetSplits,
                    borderColor: this.colors.reedGreen,
                    borderDash: [5, 5],
                    yAxisID: 'y',
                    pointRadius: 0,
                    fill: false
                },
                {
                    label: 'Distance',
                    data: distanceData,
                    borderColor: this.colors.lakeLight,
                    backgroundColor: this.colors.lakePale + '60',
                    yAxisID: 'y1',
                    type: 'bar',
                    barPercentage: 0.6
                }
            ]
        };

        const options = {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'top',
                    labels: {
                        boxWidth: 12,
                        padding: 10,
                        font: { size: 10 }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: (context) => {
                            const value = context.raw;
                            if (context.dataset.yAxisID === 'y') {
                                return `${context.dataset.label}: ${TargetsManager.formatSplit(value)}`;
                            }
                            return `${context.dataset.label}: ${TargetsManager.formatDistance(value)}m`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    type: 'linear',
                    position: 'left',
                    reverse: true,
                    title: {
                        display: true,
                        text: 'Split (/500m)',
                        font: { size: 10 }
                    },
                    ticks: {
                        callback: (value) => TargetsManager.formatSplit(value),
                        font: { size: 9 }
                    },
                    grid: {
                        color: this.colors.cream
                    }
                },
                y1: {
                    type: 'linear',
                    position: 'right',
                    title: {
                        display: true,
                        text: 'Distance (m)',
                        font: { size: 10 }
                    },
                    ticks: {
                        callback: (value) => value >= 1000 ? `${(value/1000).toFixed(0)}k` : value,
                        font: { size: 9 }
                    },
                    grid: {
                        display: false
                    }
                },
                x: {
                    grid: {
                        display: false
                    },
                    ticks: {
                        font: { size: 9 }
                    }
                }
            }
        };

        if (this.progressionChart) {
            this.progressionChart.data = chartData;
            this.progressionChart.options = options;
            this.progressionChart.update();
        } else {
            this.progressionChart = new Chart(ctx, {
                type: 'line',
                data: chartData,
                options
            });
        }
    },

    /**
     * Group workouts by month
     * @param {Array} workouts - All workouts
     * @returns {Object} - Workouts grouped by month key
     */
    groupByMonth(workouts) {
        const grouped = {};
        workouts.forEach(w => {
            const month = w.date.substring(0, 7);
            if (!grouped[month]) {
                grouped[month] = [];
            }
            grouped[month].push(w);
        });
        return grouped;
    },

    /**
     * Format date for chart labels (short)
     * @param {string} dateStr - ISO date string
     * @returns {string}
     */
    formatDateShort(dateStr) {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    },

    /**
     * Format month key for labels
     * @param {string} monthKey - Month key (YYYY-MM)
     * @returns {string}
     */
    formatMonthLabel(monthKey) {
        const [year, month] = monthKey.split('-');
        const date = new Date(year, parseInt(month) - 1);
        return date.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
    },

    /**
     * Destroy all charts (for cleanup)
     */
    destroy() {
        if (this.splitChart) {
            this.splitChart.destroy();
            this.splitChart = null;
        }
        if (this.progressionChart) {
            this.progressionChart.destroy();
            this.progressionChart = null;
        }
    }
};
