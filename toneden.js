// ==UserScript==
// @name         ToneDen Enhanced Insights
// @namespace    http://tampermonkey.net/
// @version      2025-08-15
// @description  Adds interactive charts to the ToneDen landing page insights screen
// @author       Mofesola Banjo
// @match        https://www.toneden.io/*/insights*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=toneden.io
// @grant        none
// ==/UserScript==

// ============================================================================
// INITIALIZATION AND UI SETUP
// ============================================================================

/**
 * Loads Chart.js library dynamically
 */
function loadChartJs(callback) {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/chart.js";
    script.onload = callback;
    document.head.appendChild(script);
}

/**
 * Creates the floating action button to open the insights modal
 */
function createFAB() {
    const fab = document.createElement('button');
    fab.innerText = '+';
    fab.id = 'insights-fab';
    Object.assign(fab.style, {
        position: 'fixed',
        bottom: '20px',
        right: '20px',
        zIndex: 10000,
        width: '48px',
        height: '48px',
        borderRadius: '50%',
        backgroundColor: '#6200ea',
        color: '#fff',
        fontSize: '24px',
        border: 'none',
        cursor: 'pointer'
    });
    document.body.appendChild(fab);
    fab.addEventListener('click', () => {
        document.getElementById('insights-modal').style.display = 'block';
    });
}

/**
 * Creates the main insights modal with all chart containers
 */
function createModal() {
    const modal = document.createElement('div');
    modal.id = 'insights-modal';
    modal.innerHTML = `
    <div class="insights-modal-inner">
      <button id="close-modal">X</button>
      <h2>Insights Dashboard</h2>

      <div>
        <label>
          <input type="datetime-local" id="start-date" /> — <input type="datetime-local" id="end-date" />
        </label>

        <label>
          <select id="interval-select">
            <option value="hour">Hour</option>
            <option value="day" selected>Day</option>
            <option value="week">Week</option>
          </select>
        </label>

        <label>Limit:
          <input type="number" id="limit-input" value="10" min="1" style="width: 50px" />
        </label>

        <button id="load-data-btn">Load Data</button>
      </div>

<div class="row">
    <div class="col col-lg-6">
      <h3>Sources</h3>
      <canvas id="referrer-chart" class="enhanced-insights-chart" height="50"></canvas>
    </div>
    <div class="col col-lg-6">
      <h3>Service Conversions by Referrer</h3>
      <canvas id="service-referrer-chart" class="enhanced-insights-chart" height="50"></canvas>
    </div>
</div>

<div class="row">
<div class="col col-lg-6">
      <h3>Geo - Country</h3>
      <canvas id="country-chart" class="enhanced-insights-chart" height="50"></canvas>
      </div>

<div class="col col-lg-6">
      <h3>Geo - City</h3>
      <canvas id="city-chart" class="enhanced-insights-chart" height="50"></canvas>
      </div>

<div class="col col-lg-12">
      <h3>Time-based Metrics</h3>
      <canvas id="time-chart" class="enhanced-insights-chart" height="50"></canvas>
    </div>
    </div>
    </div>
  `;
    modal.style.display = 'none';
    document.body.appendChild(modal);

    document.getElementById('close-modal').addEventListener('click', () => {
        modal.style.display = 'none';
    });
}

// ============================================================================
// DATA FETCHING FUNCTIONS
// ============================================================================

const linkId = location.href.match(/links\/(\d+)/)?.[1];

/**
 * Fetches overview data for the current link
 */
async function fetchOverview() {
    const res = await fetch(`https://www.toneden.io/api/v1/links/${linkId}/insights/overview`);
    return res.json();
}

/**
 * Fetches time-based insights data
 */
async function fetchTimeInsights(metric, start, end, interval, clickCount) {
    const params = new URLSearchParams({
        metric,
        aggregate_interval: interval,
        start_date: new Date(start).toISOString(),
        end_date: new Date(end).toISOString(),
        target_type: 'music',
        click_count: clickCount
    });

    const res = await fetch(`https://www.toneden.io/api/v1/links/${linkId}/insights?${params}`);
    const data = await res.json();

    let insights = data.insights || [];

    insights.sort((a, b) => new Date(a[interval]) - new Date(b[interval]));

    const firstValidIndex = insights.findIndex(entry => (entry.clickthroughs ?? entry.clicks) > 0);
    if (firstValidIndex > 0) {
        insights = insights.slice(firstValidIndex);
    }

    return insights;
}

/**
 * Fetches geographic insights data (country or city level)
 */
async function fetchGeoInsights(metric, level, limit, clickCount) {
    const params = new URLSearchParams({
        metric,
        aggregate_geo: level,
        limit: limit,
        target_type: 'music',
        click_count: clickCount
    });

    const res = await fetch(`https://www.toneden.io/api/v1/links/${linkId}/insights?${params}`);
    const data = await res.json();

    const insights = data.insights.map(o => {
        if (!o[level]) o[level] = 'Unknown';
        return o;
    });

    return data.insights || [];
}

/**
 * Fetches and combines referrer insights for both clicks and clickthroughs
 */
async function fetchReferrerInsights(limit, overview) {
    // Fetch clicks by referrer
    const clicksParams = new URLSearchParams({
        metric: 'clicks',
        aggregate_by_referrer: true,
        limit: limit,
        target_type: 'music',
        click_count: overview.clicks
    });

    const clicksRes = await fetch(`https://www.toneden.io/api/v1/links/${linkId}/insights?${clicksParams}`);
    const clicksData = await clicksRes.json();

    // Fetch clickthroughs by referrer
    const clickthroughsParams = new URLSearchParams({
        metric: 'clickthroughs',
        aggregate_by_referrer: true,
        limit: limit,
        target_type: 'music',
        click_count: overview.clickthroughs
    });

    const clickthroughsRes = await fetch(`https://www.toneden.io/api/v1/links/${linkId}/insights?${clickthroughsParams}`);
    const clickthroughsData = await clickthroughsRes.json();

    // Combine data by referrer
    const referrerMap = new Map();
    
    // Process clicks data
    (clicksData.insights || []).forEach(item => {
        const referrer = item.referrer || 'Direct/Unknown';
        if (!referrerMap.has(referrer)) {
            referrerMap.set(referrer, { referrer, clicks: 0, clickthroughs: 0 });
        }
        referrerMap.get(referrer).clicks = item.clicks || 0;
    });

    // Process clickthroughs data
    (clickthroughsData.insights || []).forEach(item => {
        const referrer = item.referrer || 'Direct/Unknown';
        if (!referrerMap.has(referrer)) {
            referrerMap.set(referrer, { referrer, clicks: 0, clickthroughs: 0 });
        }
        referrerMap.get(referrer).clickthroughs = item.clickthroughs || 0;
    });

    // Convert map to array and sort by total activity
    return Array.from(referrerMap.values())
        .sort((a, b) => b.clickthroughs - a.clickthroughs)
        .slice(0, limit);
}

/**
 * Fetches service-referrer insights for conversion analysis
 */
async function fetchServiceReferrerInsights(limit, clickCount) {
    const params = new URLSearchParams({
        metric: 'clickthroughs',
        aggregate_by_service: true,
        aggregate_by_referrer: true,
        target_type: 'music',
        click_count: clickCount
    });

    const res = await fetch(`https://www.toneden.io/api/v1/links/${linkId}/insights?${params}`);
    const data = await res.json();

    // Step 1: Calculate total conversions per referrer to find top 5
    const referrerTotals = new Map();
    (data.insights || []).forEach(item => {
        const referrer = item.referrer || 'Direct/Unknown';
        const clickthroughs = item.clickthroughs || 0;
        const current = referrerTotals.get(referrer) || 0;
        referrerTotals.set(referrer, current + clickthroughs);
    });

    // Step 2: Get top 5 referrers by total conversions
    const topReferrers = Array.from(referrerTotals.entries())
        .sort((a, b) => b[1] - a[1])  // Sort by total conversions desc
        .slice(0, 5)                  // Take top 5
        .map(entry => entry[0]);      // Extract referrer names

    // Step 3: Process and structure the data for grouped bar chart (filtered to top 5 referrers)
    const serviceReferrerMap = new Map();
    
    (data.insights || []).forEach(item => {
        const service = item.service || 'Unknown Service';
        const referrer = item.referrer || 'Direct/Unknown';
        const clickthroughs = item.clickthroughs || 0;
        
        // Only include if referrer is in top 5
        if (!topReferrers.includes(referrer)) return;
        
        if (!serviceReferrerMap.has(service)) {
            serviceReferrerMap.set(service, new Map());
        }
        
        serviceReferrerMap.get(service).set(referrer, clickthroughs);
    });

    // Calculate total conversions per service and sort services by total volume
    const serviceTotals = new Map();
    serviceReferrerMap.forEach((referrerData, service) => {
        let total = 0;
        referrerData.forEach(conversions => {
            total += conversions;
        });
        serviceTotals.set(service, total);
    });

    // Sort services by total conversions (descending)
    const services = Array.from(serviceTotals.entries())
        .sort((a, b) => b[1] - a[1])  // Sort by total conversions desc
        .map(entry => entry[0]);      // Extract service names

    const referrers = topReferrers; // Use top 5 referrers in order
    
    // Create datasets for each referrer using standardized colors
    const datasets = referrers.map((referrer, index) => {
        return {
            label: referrer,
            data: services.map(service => {
                const serviceData = serviceReferrerMap.get(service);
                return serviceData ? (serviceData.get(referrer) || 0) : 0;
            }),
            backgroundColor: COLOR_PALETTE[index % COLOR_PALETTE.length],
            borderColor: COLOR_PALETTE[index % COLOR_PALETTE.length],
            borderWidth: 1
        };
    });

    return {
        services,
        referrers,
        datasets
    };
}

// ============================================================================
// CHART CONFIGURATION HELPERS
// ============================================================================

/**
 * Common chart colors used across all charts
 */
const CHART_COLORS = {
    primary: '#6200ea',
    primaryTransparent: 'rgba(98, 0, 234, 0.6)',
    secondary: '#ff6b35',
    secondaryTransparent: 'rgba(255, 107, 53, 0.6)',
    tertiary: '#4caf50',
    quaternary: '#2196f3',
    quinary: '#ff9800'
};

/**
 * Standard color palette for multi-dataset charts
 */
const COLOR_PALETTE = [
    '#6200ea', '#ff6b35', '#4caf50', '#2196f3', '#ff9800',
    '#9c27b0', '#f44336', '#795548', '#607d8b', '#e91e63'
];

/**
 * Creates common chart options configuration
 */
function createBaseChartOptions() {
    return {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
            mode: 'index',
            intersect: false,
        },
        scales: {
            x: {
                display: true,
                ticks: {
                    maxTicksLimit: 12,
                    autoSkip: true
                }
            }
        },
        plugins: {
            legend: {
                display: true,
                position: 'top'
            }
        }
    };
}

/**
 * Creates dual-axis scale configuration for views/conversions charts
 */
function createDualAxisScales() {
    return {
        x: {
            display: true,
            ticks: {
                maxTicksLimit: 12,
                autoSkip: true
            }
        },
        y: {
            type: 'linear',
            display: true,
            position: 'left',
            beginAtZero: true,
            title: {
                display: true,
                text: 'Views'
            }
        },
        y1: {
            type: 'linear',
            display: true,
            position: 'right',
            beginAtZero: true,
            title: {
                display: true,
                text: 'Conversions'
            },
            grid: {
                drawOnChartArea: false,
            },
        }
    };
}

/**
 * Creates shared tooltip configuration with conversion rate calculation
 */
function createTooltipConfig(clicksData, clickthroughsData, titleFormatter) {
    return {
        mode: 'index',
        intersect: false,
        callbacks: {
            title: titleFormatter,
            label: function(context) {
                const datasetLabel = context.dataset.label;
                const value = context.parsed.y;
                return `${datasetLabel}: ${value.toLocaleString()}`;
            },
            afterBody: function(context) {
                // Calculate conversion rate
                const dataIndex = context[0].dataIndex;
                const views = clicksData[dataIndex] || 0;
                const conversions = clickthroughsData[dataIndex] || 0;
                
                let conversionRate;
                if (views === 0) {
                    conversionRate = 'N/A';
                } else {
                    const rate = (conversions / views) * 100;
                    conversionRate = rate.toFixed(rate < 10 ? 2 : 1) + '%';
                }
                
                return [``, `Conversion Rate: ${conversionRate}`];
            }
        }
    };
}

/**
 * Formats time labels for hourly intervals
 */
function formatTimeLabels(rawLabels, interval) {
    if (interval !== 'hour') return rawLabels;
    
    return rawLabels.map(ts => {
        const d = new Date(ts);
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const hour = String(d.getHours()).padStart(2, '0');
        const minute = String(d.getMinutes()).padStart(2, '0');
        return `${month}-${day} ${hour}:${minute}`;
    });
}

/**
 * Destroys existing chart if present
 */
function destroyExistingChart(ctx) {
    if (ctx._chart) ctx._chart.destroy();
}

// ============================================================================
// CHART RENDERING FUNCTIONS
// ============================================================================

function renderTimeChart(canvasId, timeData, interval = 'day') {
    const ctx = document.getElementById(canvasId).getContext('2d');
    destroyExistingChart(ctx);

    // Extract labels and data for both metrics
    const rawLabels = timeData.map(d => d.day?.split('T')[0] || d.hour);
    const clicksData = timeData.map(d => d.clicks || 0);
    const clickthroughsData = timeData.map(d => d.clickthroughs || 0);

    // Format labels for hourly intervals
    const labels = formatTimeLabels(rawLabels, interval);
    const chartType = interval === 'hour' ? 'line' : 'bar';

    // Create tooltip title formatter for time charts
    const titleFormatter = function(context) {
        const label = context[0].label;
        if (interval === 'hour') {
            const parts = label.split(' ');
            if (parts.length === 2) {
                const [datePart, timePart] = parts;
                const [month, day] = datePart.split('-');
                return `${month}/${day} ${timePart}`;
            }
            return label;
        } else {
            const date = new Date(label);
            return date.toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric'
            });
        }
    };

    const options = createBaseChartOptions();
    options.scales = createDualAxisScales();
    options.plugins.tooltip = createTooltipConfig(clicksData, clickthroughsData, titleFormatter);

    ctx._chart = new Chart(ctx, {
        type: chartType,
        data: {
            labels,
            datasets: [
                {
                    label: 'Views',
                    data: clicksData,
                    backgroundColor: chartType === 'bar' ? `rgba(98, 0, 234, 0.6)` : `rgba(98, 0, 234, 0.1)`,
                    borderColor: CHART_COLORS.primary,
                    borderWidth: 2,
                    fill: chartType !== 'line',
                    yAxisID: 'y'
                },
                {
                    label: 'Conversions',
                    data: clickthroughsData,
                    backgroundColor: chartType === 'bar' ? `rgba(255, 107, 53, 0.6)` : `rgba(255, 107, 53, 0.1)`,
                    borderColor: CHART_COLORS.secondary,
                    borderWidth: 2,
                    fill: chartType !== 'line',
                    yAxisID: 'y1'
                }
            ]
        },
        options
    });
}

/**
 * Renders a dual-axis bar chart for geographic data (country or city)
 */
function renderGeoChart(canvasId, geoData, labelKey, titlePrefix) {
    const ctx = document.getElementById(canvasId).getContext('2d');
    destroyExistingChart(ctx);

    const labels = geoData.map(d => d[labelKey]);
    const clicksData = geoData.map(d => d.clicks || 0);
    const clickthroughsData = geoData.map(d => d.clickthroughs || 0);

    // Create tooltip title formatter for geo charts
    const titleFormatter = function(context) {
        return `${titlePrefix}: ${context[0].label}`;
    };

    const options = createBaseChartOptions();
    options.scales = createDualAxisScales();
    options.plugins.tooltip = createTooltipConfig(clicksData, clickthroughsData, titleFormatter);

    ctx._chart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                {
                    label: 'Views',
                    data: clicksData,
                    backgroundColor: CHART_COLORS.primaryTransparent,
                    borderColor: CHART_COLORS.primary,
                    borderWidth: 1,
                    fill: true,
                    yAxisID: 'y'
                },
                {
                    label: 'Conversions',
                    data: clickthroughsData,
                    backgroundColor: CHART_COLORS.secondaryTransparent,
                    borderColor: CHART_COLORS.secondary,
                    borderWidth: 1,
                    fill: true,
                    yAxisID: 'y1'
                }
            ]
        },
        options
    });
}

function renderCountryChart(canvasId, countryData) {
    renderGeoChart(canvasId, countryData, 'country', 'Country');
}

function renderCityChart(canvasId, cityData) {
    renderGeoChart(canvasId, cityData, 'city', 'City');
}

function renderReferrerChart(canvasId, referrerData) {
    const ctx = document.getElementById(canvasId).getContext('2d');
    destroyExistingChart(ctx);

    const labels = referrerData.map(d => d.referrer);
    const clicksData = referrerData.map(d => d.clicks);
    const clickthroughsData = referrerData.map(d => d.clickthroughs);

    const options = createBaseChartOptions();
    options.scales = createDualAxisScales();
    // Referrer chart doesn't need conversion rate tooltip, so use simpler tooltip
    options.plugins.tooltip = {
        mode: 'index',
        intersect: false,
        callbacks: {
            title: function(context) {
                return `Source: ${context[0].label}`;
            },
            label: function(context) {
                const datasetLabel = context.dataset.label;
                const value = context.parsed.y;
                return `${datasetLabel}: ${value.toLocaleString()}`;
            }
        }
    };

    ctx._chart = new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: [
                {
                    label: 'Views',
                    data: clicksData,
                    backgroundColor: 'rgba(98, 0, 234, 0.1)',
                    borderColor: CHART_COLORS.primary,
                    borderWidth: 2,
                    fill: false,
                    yAxisID: 'y'
                },
                {
                    label: 'Conversions',
                    data: clickthroughsData,
                    backgroundColor: 'rgba(255, 107, 53, 0.1)',
                    borderColor: CHART_COLORS.secondary,
                    borderWidth: 2,
                    fill: false,
                    yAxisID: 'y1'
                }
            ]
        },
        options
    });
}

function renderServiceReferrerChart(canvasId, serviceReferrerData) {
    const ctx = document.getElementById(canvasId).getContext('2d');
    destroyExistingChart(ctx);

    const { services, datasets } = serviceReferrerData;

    const options = createBaseChartOptions();
    options.scales = {
        x: {
            display: true,
            ticks: {
                maxTicksLimit: 15,
                autoSkip: true
            }
        },
        y: {
            beginAtZero: true,
            title: {
                display: true,
                text: 'Conversions (Clickthroughs)'
            }
        }
    };
    options.plugins.tooltip = {
        mode: 'index',
        intersect: false,
        callbacks: {
            title: function(context) {
                return `Service: ${context[0].label}`;
            },
            label: function(context) {
                return `${context.dataset.label}: ${context.parsed.y} conversions`;
            },
            afterBody: function(context) {
                const service = context[0].label;
                let totalForService = 0;
                
                // Calculate total conversions for this service across all referrers
                context.forEach(item => {
                    totalForService += item.parsed.y;
                });
                
                return [``, `Total for ${service}: ${totalForService} conversions`];
            }
        }
    };

    ctx._chart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: services,
            datasets: datasets
        },
        options
    });
}

function renderServiceCountryChart(canvasId, serviceCountryData) {
    const ctx = document.getElementById(canvasId).getContext('2d');
    if (ctx._chart) ctx._chart.destroy(); // Cleanup previous

    const { countries, topServices, countryServiceMap } = serviceCountryData;

    // Create datasets for each service using standardized colors
    const datasets = topServices.map((service, index) => {
        const data = countries.map(country => {
            const countryData = countryServiceMap.get(country);
            return countryData ? (countryData.get(service) || 0) : 0;
        });

        return {
            label: service,
            data: data,
            backgroundColor: `rgba(${hexToRgb(COLOR_PALETTE[index % COLOR_PALETTE.length])}, 0.1)`,
            borderColor: COLOR_PALETTE[index % COLOR_PALETTE.length],
            borderWidth: 2,
            fill: false,
            tension: 0.1
        };
    });

    ctx._chart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: countries,
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false,
            },
            scales: {
                x: {
                    display: true,
                    ticks: {
                        maxTicksLimit: 12,
                        autoSkip: true
                    }
                },
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: 'Conversions (Clickthroughs)'
                    }
                }
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'top'
                },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    callbacks: {
                        title: function(context) {
                            return `Country: ${context[0].label}`;
                        },
                        label: function(context) {
                            return `${context.dataset.label}: ${context.parsed.y} conversions`;
                        }
                    }
                }
            }
        }
    });
}

// Helper function to convert hex to rgb
function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ?
        `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}` :
        '0, 0, 0';
}

// ============================================================================
// DATA PROCESSING HELPERS
// ============================================================================

/**
 * Merges time-based data from clicks and clickthroughs into a single dataset
 */
function mergeTimeData(clicksData, clickthroughsData) {
    const timeDataMap = new Map();
    
    // Process clicks data
    clicksData.forEach(item => {
        const timeKey = item.day || item.hour;
        if (!timeDataMap.has(timeKey)) {
            timeDataMap.set(timeKey, { day: item.day, hour: item.hour, clicks: 0, clickthroughs: 0 });
        }
        timeDataMap.get(timeKey).clicks = item.clicks || 0;
    });
    
    // Process clickthroughs data
    clickthroughsData.forEach(item => {
        const timeKey = item.day || item.hour;
        if (!timeDataMap.has(timeKey)) {
            timeDataMap.set(timeKey, { day: item.day, hour: item.hour, clicks: 0, clickthroughs: 0 });
        }
        timeDataMap.get(timeKey).clickthroughs = item.clickthroughs || 0;
    });
    
    // Convert map to array and sort by time
    return Array.from(timeDataMap.values()).sort((a, b) => {
        const timeA = new Date(a.day || a.hour);
        const timeB = new Date(b.day || b.hour);
        return timeA - timeB;
    });
}

/**
 * Merges geographic data from clicks and clickthroughs into a single dataset
 */
function mergeGeoData(clicksData, clickthroughsData, keyField, limit) {
    const geoDataMap = new Map();
    
    // Process clicks data
    clicksData.forEach(item => {
        const key = item[keyField] || 'Unknown';
        if (!geoDataMap.has(key)) {
            const geoItem = { clicks: 0, clickthroughs: 0 };
            geoItem[keyField] = key;
            geoDataMap.set(key, geoItem);
        }
        geoDataMap.get(key).clicks = item.clicks || 0;
    });
    
    // Process clickthroughs data
    clickthroughsData.forEach(item => {
        const key = item[keyField] || 'Unknown';
        if (!geoDataMap.has(key)) {
            const geoItem = { clicks: 0, clickthroughs: 0 };
            geoItem[keyField] = key;
            geoDataMap.set(key, geoItem);
        }
        geoDataMap.get(key).clickthroughs = item.clickthroughs || 0;
    });
    
    // Convert map to array and sort by total activity (clicks + clickthroughs)
    return Array.from(geoDataMap.values())
        .sort((a, b) => (b.clicks + b.clickthroughs) - (a.clicks + a.clickthroughs))
        .slice(0, limit);
}

// ============================================================================
// MAIN DATA LOADING FUNCTION
// ============================================================================

async function loadData() {
    const start = document.getElementById('start-date').value;
    const end = document.getElementById('end-date').value;
    const interval = document.getElementById('interval-select').value;
    const limit = document.getElementById('limit-input').value;

    const overview = await fetchOverview();
    const clickCount = overview.clicks;

    // Referrer chart - shows both clicks and clickthroughs
    const referrerData = await fetchReferrerInsights(limit, overview);
    renderReferrerChart('referrer-chart', referrerData);

    // Service-Referrer chart - shows conversions by service and referrer
    const serviceReferrerData = await fetchServiceReferrerInsights(limit, clickCount);
    renderServiceReferrerChart('service-referrer-chart', serviceReferrerData);

    // Time-based chart - fetch and merge both metrics
    const [timeClicksData, timeClickthroughsData] = await Promise.all([
        fetchTimeInsights('clicks', start, end, interval, clickCount),
        fetchTimeInsights('clickthroughs', start, end, interval, overview.clickthroughs)
    ]);
    const mergedTimeData = mergeTimeData(timeClicksData, timeClickthroughsData);
    renderTimeChart('time-chart', mergedTimeData, interval);

    // Country chart - fetch and merge both metrics
    const [countryClicksData, countryClickthroughsData] = await Promise.all([
        fetchGeoInsights('clicks', 'country', limit, clickCount),
        fetchGeoInsights('clickthroughs', 'country', limit, overview.clickthroughs)
    ]);
    const mergedCountryData = mergeGeoData(countryClicksData, countryClickthroughsData, 'country', limit);
    renderCountryChart('country-chart', mergedCountryData);

    // City chart - fetch and merge both metrics
    const [cityClicksData, cityClickthroughsData] = await Promise.all([
        fetchGeoInsights('clicks', 'city', limit, clickCount),
        fetchGeoInsights('clickthroughs', 'city', limit, overview.clickthroughs)
    ]);
    const mergedCityData = mergeGeoData(cityClicksData, cityClickthroughsData, 'city', limit);
    renderCityChart('city-chart', mergedCityData);
}

// ============================================================================
// EVENT HANDLERS AND INITIALIZATION
// ============================================================================

/**
 * Attaches event listeners to UI elements
 */
function attachEventListeners() {
    document.getElementById('load-data-btn').addEventListener('click', loadData);
}

/**
 * Populates default date values and loads initial data
 */
function populateDefaults() {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0);
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59);

    document.getElementById('start-date').value = startOfMonth.toISOString().slice(0, 16);
    document.getElementById('end-date').value = endOfToday.toISOString().slice(0, 16);

    loadData();
}

// ============================================================================
// STYLES AND INITIALIZATION
// ============================================================================

/**
 * Injects CSS styles for the insights modal and components
 */
function injectStyles() {
    const style = document.createElement('style');
    style.textContent = `
    #insights-modal {
      display: none;
      position: fixed;
      top: 0;
      left: 0;
      height: 100%;
      width: 100%;
      background: rgba(0, 0, 0, 0.75);
      z-index: 999999;
    }

    #insights-modal .insights-modal-inner {
  position: fixed;
  top: 0%;
  left: 0%;
  width: 100%;
  height: 100%;
  background: #1c1c1c;
  color: #f1f1f1;
  border-radius: 5px;
  box-shadow: 0 0 20px rgba(0,0,0,0.8);
  padding: 24px;
  overflow-y: auto;
  font-family: sans-serif;
}

    #insights-modal h2, #insights-modal h3 {
      margin-top: 0;
      color: #fff;
    }

    #insights-modal label {
      margin-right: 16px;
    }

    #insights-modal input,
    #insights-modal select {
      background: #333;
      color: #f1f1f1;
      border: 1px solid #555;
      border-radius: 6px;
      padding: 4px 8px;
      margin-right: 8px;
    }

    #insights-modal button {
      background-color: #6200ea;
      color: #fff;
      border: none;
      padding: 6px 12px;
      border-radius: 6px;
      cursor: pointer;
      font-weight: bold;
    }

    #insights-modal button:hover {
      background-color: #7a1ef3;
    }

    #close-modal {
      background: transparent;
      color: #fff;
      font-size: 18px;
      font-weight: bold;
      border: none;
      position: absolute;
      top: 12px;
      right: 12px;
      cursor: pointer;
    }

    #insights-modal canvas {
      background: #d9d9d9;
      border-radius: 8px;
      margin-bottom: 32px;
    }

    #insights-modal > div > div {
      margin-bottom: 24px;
    }

    canvas.enhanced-insights-chart {
  max-width: 100% !important;
  max-height: 400px !important;
  overflow-x: auto;
  margin-top: 1rem;
}

  `;
    document.head.appendChild(style);
}

/**
 * Main initialization function - sets up the entire insights dashboard
 */
(function() {
    'use strict';
    loadChartJs(() => {
        injectStyles();
        createFAB();
        createModal();
        attachEventListeners();
        populateDefaults();
    });
})();
