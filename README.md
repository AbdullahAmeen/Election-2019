# Afghanistan's 2019 presidential election

An interactive map of how all 34 provinces voted. Open `index.html` in a browser; it needs no server, internet connection, map key or build step.

| File | What it holds |
| --- | --- |
| `index.html` | Page text and national figures |
| `css/election.css` | Styling, light and dark colours |
| `js/election.js` | Map, side panel, province comparison |
| `data/provinces.js` | What the page loads: final votes and simplified outlines |
| `data/final-results-by-province.csv` | The same final votes as a table |

`data/datafile1.geojson` is the original full-detail map. Its votes, like the older CSV files, are close to the preliminary count and are not used on the page. In the simplified copy, an area where Logar and Nangarhar overlapped is assigned to Logar, which matches the areas recorded in the file.

All votes on the page are the final results of 18 February 2020, taken from the Wikipedia table that cites the Independent Election Commission. The 34 provinces add up exactly to the national totals.

Fonts (Bricolage Grotesque, Instrument Sans, Vazirmatn) are under the SIL Open Font License 1.1. The map uses Leaflet.
