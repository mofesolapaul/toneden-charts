// ==UserScript==
// @name         ToneDen UI cleanup
// @namespace    http://tampermonkey.net/
// @version      2025-08-15
// @description  Makes the ToneDen landing page insights page more compact, and surfaces the important conversions information first.
// @author       Mofesola Banjo
// @match        https://www.toneden.io/links/*/insights
// @icon         https://www.google.com/s2/favicons?sz=64&domain=toneden.io
// @grant        none
// ==/UserScript==

(async function() {
    'use strict';

    // Extract link ID dynamically from the current URL
    const linkId = location.href.match(/links\/(\d+)/)?.[1];
    if (!linkId) {
        console.error('Could not extract link ID from URL');
        return;
    }

    await new Promise((resolve) => {
        setTimeout(() => resolve(), 2500);
    });

    const response = await fetch(`https://www.toneden.io/api/v1/links/${linkId}/insights?metric=clickthroughs&click_count=816&target_type=music&limit=10&aggregate_by_referrer=true`);
    const { insights } = await response.json();

    const overview = await (await fetch(`https://www.toneden.io/api/v1/links/${linkId}/insights/overview`)).json();

    const map = {};
    insights.forEach(i => (map[i.referrer] = i.clickthroughs))

    modifyClickSummaries(overview);
    reorderInsightBlocks();
    await reworkReferrerInfo(map);
})();

function modifyClickSummaries(overview) {
    const performanceBrief = document.querySelector('.inishgts-results-content-text');

    performanceBrief.innerHTML = `
    ${performanceBrief.innerHTML}
    <hr>
    <strong>${overview.clicks}</strong> views,
    <strong>${overview.clickthroughs}</strong> conversions`;

    document.querySelector('.insights-body .insights-section.insights-section-collapse').remove();
}

function reorderInsightBlocks() {
    const newOrder = [0, 3, 1, 2, 4];
    const insightBlocks = Array.from(document.querySelector('.insights-body').children);
    newOrder.forEach(i => document.querySelector('.insights-body').appendChild(insightBlocks[i]));
}

async function reworkReferrerInfo(clickThroughMap) {
    // Extract link ID dynamically from the current URL
    const linkId = location.href.match(/links\/(\d+)/)?.[1];
    if (!linkId) {
        console.error('Could not extract link ID from URL');
        return;
    }

    const response = await fetch(`https://www.toneden.io/api/v1/links/${linkId}/insights?metric=clicks&click_count=816&target_type=music&limit=10&aggregate_by_referrer=true`);
    const { insights } = await response.json();

    const clicksMap = {}
    insights.sort((a, b) => a.clicks - b.clicks);
    insights.forEach(i => (clicksMap[i.referrer] = i.clicks))

    const referrerTitle = document.querySelectorAll('.insights-referrer-row .ant-statistic-title')[0];
    const referrerBlock = referrerTitle.parentElement.parentElement;
    const referrerContainer = referrerBlock.parentElement;

    referrerContainer.innerHTML = '';

    Object.entries(clicksMap).forEach(entry => {
        const newBlock = referrerBlock.cloneNode();
        newBlock.innerHTML = referrerBlock.innerHTML;

        let text = `${entry[0]} – `;
        const clickThroughs = clickThroughMap[entry[0]] ?? 0;
        const referrer = entry[0] === 'null' ? 'Unknown' : entry[0];

        newBlock.querySelector('.ant-statistic-title').innerHTML = `${referrer} – <strong>${clickThroughs}</strong>/${entry[1]}`;
        newBlock.querySelector('.ant-statistic-content').remove();

        referrerContainer.prepend(newBlock);
    });
}
