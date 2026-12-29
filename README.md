# Company search

[Open the demo](https://company-search-parth-lahane.jammyjoust512.chatgpt.site)

A small, browser-based directory for FileSure's [600 fictional company records](https://careers.filesure.in/public/data/companies.csv). There are 424 distinct registered names and 90 rows with former names. The company number (CIN) identifies the record, including when two companies have the same name, state and status.

## Run locally

From the repository root, use Python 3 to serve the static files.

```sh
python -m http.server 8000 --directory dist
```

Open http://localhost:8000/ in a browser. The page loads the CSV with fetch, so opening the HTML directly from disk will fail. To deploy, serve the contents of `dist/` over HTTPS. No build step, secret or database is required.

## Try it

| Query | Check |
| --- | --- |
| Manthan logstics | Filter to Telangana and Active. The two matching companies were incorporated in 1997 and 2000. Open either for capital and former name. |
| Everlien Foods Pvt Ltd | Quillon Agro India Private Limited appears with its former name and a close-match label. |
| U91543WB1991PTC100412 | A single changed digit finds the record ending in 411. Verify the displayed CIN before relying on a close match. |
| Aarohan Agro Ldt | The shorter Limited name ranks ahead of the Private Limited variant. |
| zzzzzz | The empty state offers a way back. Paste over 120 characters to see a separate length warning. |

## How it works

- **Data and search** live in `dist/search.mjs`. The parser checks the supplied unquoted CSV format, rejects duplicate CINs and normalizes both names once. The search folds case, punctuation, common diacritics and legal abbreviations. It scores each distinct normalized name once per search.
- **Ranking** puts exact numbers and names ahead of partial and approximate matches. Word matching uses bounded optimal string alignment distance. An adjacent swap counts as one edit. Tokens shorter than three characters require a prefix match. Longer words allow one edit, or two from seven characters, capped at two overall. Unmatched words reduce the score slightly. Near numbers require at least six characters and at most one edit to the full CIN, prefix or suffix. All rows retain their original display values.
- **Presentation** lives in `dist/app.mjs`, `dist/index.html`, `dist/icons.mjs` and `dist/style.css`. Typing waits 75 ms before matching. Submit triggers an immediate search. State, status and saved filters intersect before sorting and pagination. Only ten rows are rendered at once. Bookmarks store only CINs in local storage and stay on that browser. Queries stay local.
- **Trade-offs** are specific to this dataset. A linear scan is small enough for 600 records. A national directory would need an indexed server-side search, server pagination and measured relevance on real queries. A general CSV importer would need quoted-field support. These fictional records have no digits in their names, so the query classifier treats multiple digits as a number search. A match is a candidate, never proof of identity.

## Tests

Run with Node.js 20 or newer. There are no packages to install.

```sh
node --test tests/search.test.mjs
```

The tests check every current and former name, every CIN and a changed final digit for each CIN, plus filter combinations, duplicates, ordering, misspellings, malformed input and empty queries. Browser checks cover mobile layout, opening details, saving and removing bookmarks, and recovery after an oversized query.

## Attribution

The CSV is the supplied FileSure exercise data. This is an independent demo with a custom mark and skyline. Inter is served locally as a subset under the [SIL Open Font License](dist/fonts/OFL.txt).
