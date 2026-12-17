# Interactive incident map

Camera reports now carry the location captured with the photo into the report and its map pin. The map combines a live incident layer with a filtered report list and a mobile sheet.

## Implemented

- Leaflet map with touch/keyboard navigation, zoom, current location, report clusters, fit-to-reports, and explicit search-this-area.
- Category, lifecycle status, date, keyword, ownership and distance/newest filters. Selected incidents show photo, coordinates, GPS accuracy, directions, share link, full report and community updates.
- Live community lifecycle updates change status badges and resolved markers. Existing audience/block rules continue to control which report coordinates can be read; sensitive-content preferences also apply.
- Fresh camera GPS is associated with each captured file, including the first remaining photo after removing captures. Gallery evidence clears inherited location. A denied or unavailable fix produces no invented pin.
- Reports started on the map return to the submitted incident's pin. Native camera evidence in the report wizard also requests a fresh location.
- Corrected report serialization to preserve Firestore server timestamps; date filters now include newly submitted reports.
- Map code and styles load only when the map route is opened.

## Verification

Production build and nine focused regression tests passed. Browser checks used real application code and Firebase SDKs with local demo emulators:

| Boundary | Result |
| --- | --- |
| Stored coordinates to map markers/list | Passed; categories and clusters rendered at the saved positions |
| Filters and incident details | Passed; category, keywords, ownership and live lifecycle status |
| Live database changes | Passed; inserted report appeared without reload and resolution changed its badge |
| Privacy revocation | Passed; another author's newly private report disappeared from both list and marker layer |
| Map controls | Passed; zoom, search-this-area and current-location recentering |
| Camera to report to database to map | Passed; exact test coordinates 19.076937, 72.878123 and camera provenance persisted, then opened as the selected pin |
| Date persistence/filter | Passed; native Firestore timestamps persisted and the new report appeared in the 24-hour filter |
| Gallery evidence | Passed; no device or previous camera location was silently attached |
| Mobile layouts | Passed at 360, 390 and 430px portrait widths, a keyboard-sized viewport, 844px landscape and 1024px tablet; map, list and details fit without overflow |

Cloudinary upload responses and AI verification decisions were controlled fixtures. The browser test did not create a production post or upload; physical-device GPS precision and AI image classification were not assessed by these tests. Evidence screenshots and the latest focused run are in `artifacts/incident-map/`.

## Design references

- [FixMyStreet report filtering and public reporting patterns](https://fixmystreet.org/pro-manual/print/)
- [Leaflet 1.9.4 stable documentation](https://leafletjs.com/reference-1.9.4.html)
- [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/): visible attribution, standard browser caching and on-screen tile loading; no offline tile prefetch.
