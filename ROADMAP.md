# LankaNav Pro roadmap

This roadmap is intentionally honest about the current stage: LankaNav Pro begins as a small web prototype, not a finished navigation product.

## v0.1 — public prototype

- [x] Leaflet/OpenStreetMap map
- [x] Browser geolocation and accuracy display
- [x] UK place/postcode search with Nominatim
- [x] Driving route with OSRM
- [x] Distance, duration, arrival time and turn list
- [x] Spoken next-turn guidance
- [x] Saved places on-device
- [x] Installable PWA shell
- [ ] Publish the repository and a live HTTPS demo
- [ ] Collect real feedback from first testers
- [ ] Add screenshots to the README

## v0.2 — make navigation state reliable

- [ ] Track progress along the route instead of only nearest manoeuvre
- [ ] Detect off-route driving and offer re-routing
- [ ] Announce turns at sensible distances
- [ ] Add route alternatives where the routing provider supports them
- [ ] Remember recent destinations
- [ ] Add unit tests for formatting and instruction generation
- [ ] Improve denied-location and offline error states
- [ ] Welsh and English interface toggle

## v0.3 — responsible public deployment

- [ ] Replace public demo geocoding/routing with self-hosted or properly licensed services
- [ ] Add rate-limit and abuse protections
- [ ] Publish a privacy notice for the hosted demo
- [ ] Add automated browser tests
- [ ] Accessibility audit with keyboard and screen-reader testing
- [ ] Investigate traffic, roadworks and speed-limit data sources and their licences

## Later ideas

- [ ] Offline regional map packs with clear storage controls
- [ ] EV charging, parking and fuel stops
- [ ] Multi-stop routes
- [ ] Shareable route links without accounts
- [ ] Native iOS/Android app research, including CarPlay/Android Auto requirements
- [ ] Community translation workflow

## Non-goals for now

- Selling location data
- Advertising or behavioural tracking
- Encouraging interaction while driving
- Claiming traffic or arrival estimates are guaranteed
- Copying proprietary map or traffic data
