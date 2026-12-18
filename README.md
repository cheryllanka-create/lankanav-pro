# LankaNav Pro

A free, open-source sat-nav prototype for the web.

LankaNav Pro is a small progressive web app (PWA) that shows a live map, finds your location, searches for UK places, calculates a driving route, lists turn-by-turn instructions and can speak the next turn. It is built with plain HTML, CSS and JavaScript so new contributors can read the whole app without a build step.

> **Status:** early prototype (`v0.1.0`). It is not a replacement for a dedicated sat-nav and must not be interacted with while driving. Map, search and routing data can be incomplete or out of date.

## Features

- Interactive OpenStreetMap map using Leaflet
- Browser geolocation with current-position marker and accuracy circle
- UK place and postcode search using Nominatim
- Tap the map to set a destination pin
- Driving routes using the OSRM public demo service
- Distance, estimated duration and arrival time
- Turn-by-turn instruction list
- Optional spoken next-turn guidance using the browser speech synthesiser
- Follow-me mode, live GPS speed and accuracy display
- Saved places stored locally on the device
- Installable PWA shell with an offline app shell (live maps/routes still need internet)
- Responsive layout for phones and desktop

## Try it locally

No build step or package install is needed.

```bash
cd lankanav-pro
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

Geolocation generally requires a secure context. `localhost` is treated as secure by modern browsers; a deployed copy should use HTTPS.

You can also open `index.html` directly for a quick look, but the service worker and some browser features work best through a local server or HTTPS deployment.

## How it works

| Part | Technology / service |
| --- | --- |
| Map rendering | [Leaflet](https://leafletjs.com/) |
| Map data and tiles | [OpenStreetMap](https://www.openstreetmap.org/) contributors |
| Place search | [Nominatim](https://nominatim.org/) |
| Driving routes | [OSRM](https://project-osrm.org/) public demo server |
| Location | Browser Geolocation API |
| Voice | Browser Speech Synthesis API |
| Saved places | Browser `localStorage` |

The public Nominatim and OSRM demo services have usage limits and are not suitable for heavy production traffic. A public deployment with meaningful traffic should use its own geocoding/routing services or a provider whose terms allow that use. See the roadmap.

## Project structure

```text
.
├── index.html              # Page structure
├── styles.css              # Responsive dark UI
├── app.js                  # Map, GPS, search, routing and voice logic
├── manifest.webmanifest    # PWA metadata
├── service-worker.js       # Offline app-shell cache
├── assets/icon.svg         # App icon
├── docs/
│   ├── application-draft.md
│   └── publishing.md
├── ROADMAP.md
├── CONTRIBUTING.md
└── LICENSE
```

## Privacy

- Your GPS position is processed in your browser.
- Search text is sent to Nominatim to find places.
- Start and destination coordinates are sent to OSRM to calculate a route.
- Saved places stay in your browser's local storage.
- LankaNav Pro itself has no account system, analytics or tracking in this prototype.

Do not save a home address on a shared device if that would be unsafe.

## Contributing

Bug reports, route/search problems, accessibility improvements and small focused pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first.

Good first contributions include:

- clearer turn instruction wording;
- Welsh-language interface text;
- better handling when GPS permission is denied;
- tests for distance, duration and instruction formatting;
- screenshots and documentation improvements;
- accessibility fixes.

## Roadmap

See [ROADMAP.md](ROADMAP.md). Planned work includes route alternatives, better navigation state tracking, traffic-aware provider research, offline map packs, and eventually a native app if the web prototype proves useful.

## Licence

MIT — see [LICENSE](LICENSE).

Map data is © OpenStreetMap contributors and available under the Open Data Commons Open Database License (ODbL). Leaflet is separately licensed by its authors.
