# Zakat Calculator — free iPhone web app

This package recreates the supplied Android calculator as an installable, offline-friendly Progressive Web App (PWA).

## Features
- Rates and Gold/Silver Nisab selection
- Family-member profiles and individual calculations
- Original asset categories, metal purity factors, debt deductions, and 2.5% calculation
- Automatic saving in the browser on the device
- JSON backup and restore
- Previous-year summary records
- Print / Save as PDF from the iPhone share/print interface
- Excel (.xlsx/.xls) and CSV import with a review-before-import step
- Downloadable starter Excel template
- Browser-side workbook parsing; portfolio contents are not submitted to an app backend
- Dark emerald and gold interface
- Offline cache after the first successful load

## Excel import notes
- Import recognises common headings and worksheet names, but Excel workbooks vary. Always review detected rows and amounts before accepting them.
- Rows without a recognised person/category/value are skipped; categories not present remain zero.
- For best results, use a table with headings such as Person/Holder, Category, Amount/Current Value, Weight (g), Metal and Purity.
- The Excel parser is loaded from a public CDN on first use, so internet access is needed to load that library. The workbook itself is parsed in the browser and is not uploaded to that CDN.
- Currency conversion is not inferred from a workbook. Ensure imported amounts use one reporting currency before calculating.

## Important limitations
- This is a web app, not a signed native iOS `.ipa`.
- It does not use Face ID.
- Data is stored in Safari website storage on that iPhone. Clearing Safari website data can erase it; use the backup feature regularly.
- To add it to the iPhone Home Screen, it must be served from an HTTPS address. This ZIP alone is not an HTTPS-hosted URL.
- The original calculator's calculation approach has been retained; this tool is not a religious ruling or tax/financial advice.

## Free hosting option
You can publish these files using GitHub Pages (free):
1. Create or sign in to a GitHub account.
2. Create a new public repository, for example `zakat-calculator`.
3. Upload all files in this folder to the repository's root.
4. In repository Settings → Pages, choose Deploy from a branch, select `main` and `/ (root)`, then Save.
5. After GitHub Pages publishes the site, open its HTTPS URL in Safari on the iPhone.
6. Tap Share → Add to Home Screen.

Once opened and cached, the app can work offline. Keep the HTTPS page URL saved so it can be opened again if needed.

## Local testing
Open `index.html` in a desktop browser. PWA installation and service-worker offline caching require HTTPS or localhost.
