# ToneDen Insights Enhancement

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Userscript](https://img.shields.io/badge/Userscript-Tampermonkey-blue.svg)](https://www.tampermonkey.net/)
[![Version](https://img.shields.io/badge/Version-1.0-green.svg)](https://github.com/user/repo/releases)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-orange.svg)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)

> Toneden is a great tool considering it's free, but the landing page insights suck! These scripts make the insights more informative.

Two userscripts that enhance ToneDen's basic insights page with better UI and interactive charts.

## 🚀 Installation

1. Install [Tampermonkey](https://www.tampermonkey.net/)
2. Copy [`toneden-cleanup.js`](toneden-cleanup.js) and [`toneden.js`](toneden.js) into new userscripts
3. Visit any ToneDen insights page: `https://www.toneden.io/links/*/insights`

## ✨ Features

**`toneden-cleanup.js`** - Cleans up the UI:
- Reorganizes page layout for better readability
- Shows conversion rates for each traffic source
- Surfaces key metrics (views/conversions) at the top

**`toneden.js`** - Adds interactive analytics dashboard:
- Click the purple "+" button to open enhanced charts
- Time-based trends, geographic breakdowns, referrer analysis
- Shows views vs conversions with automatic conversion rate calculation
- Powered by Chart.js

## 📖 Usage

The cleanup script runs automatically. For the analytics dashboard, click the floating "+" button, set your date range, and click "Load Data" to generate interactive charts.

## 📸 Screenshots

**Cleaned up UI:**
![Original ToneDen Interface](screenshots/Screenshot%202025-08-15%20at%2012.13.11.png)

**Tamper monkey interface:**
![After Cleanup Script](screenshots/Screenshot%202025-08-15%20at%2012.20.33.png)

### Enhanced Analytics Dashboard

**Interactive Charts & Metrics:**
![Interactive Charts](screenshots/Screenshot%202025-08-15%20at%2012.21.17.png)

**Detailed Conversion Tracking:**
![Geographic Analysis](screenshots/Screenshot%202025-08-15%20at%2012.23.16.png)

![Conversion Tracking](screenshots/Screenshot%202025-08-15%20at%2012.23.42.png)

## 🌐 Browser Compatibility

Works in Chrome, Firefox, Safari, and Edge with any userscript manager.

## 🛠️ Troubleshooting

**Dashboard not appearing?** Ensure both scripts are enabled in Tampermonkey and refresh the page.

**Charts not loading?** Verify you're on a valid ToneDen insights URL and try a different date range.

## 🤝 Contributing

Found a bug or have a feature request? Contributions are welcome! Fork the repo and submit a pull request.

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.