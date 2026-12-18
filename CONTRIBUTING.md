# Contributing to LankaNav Pro

Thanks for helping make a free, open sat-nav that anyone can inspect and improve.

## Before you start

- Search existing issues before opening a new one.
- For a large feature, open an issue first so the approach can be agreed.
- Keep pull requests small and focused.
- Do not add analytics, advertising, account requirements or tracking.
- Do not commit API keys, passwords, personal addresses or precise location traces.
- Respect the usage policies of OpenStreetMap, Nominatim and OSRM. Do not add code that hammers public demo services.

## Run the project

```bash
python3 -m http.server 8000
```

Open <http://localhost:8000>. Test in at least one desktop browser and, if possible, a phone-sized viewport.

## Make a change

1. Fork the repository.
2. Create a branch such as `fix/gps-denied-message`.
3. Make the smallest change that solves the issue.
4. Check JavaScript syntax:

   ```bash
   node --check app.js
   node --check service-worker.js
   ```

5. Manually test the affected flow: location, search, route, turn list, voice or saved places.
6. Open a pull request explaining what changed, why, and how you tested it. Add screenshots for visible UI changes.

## Code style

- Plain HTML, CSS and JavaScript; no build step unless there is a strong reason.
- Use clear names and comments for non-obvious behaviour.
- Prefer accessible HTML, visible focus states and text labels over icon-only controls.
- Handle network and permission failures with a helpful message.
- Never claim a route is safe or legally driveable; the driver remains responsible.

## Reporting bugs

Include:

- device and browser;
- what you searched for (avoid a private home address);
- what you expected;
- what happened;
- whether location permission was allowed;
- screenshots if safe to share.

## Reporting map or route errors

LankaNav Pro displays third-party data. If a road, place or turn restriction is wrong in OpenStreetMap, fixing it upstream helps every map user. Link the relevant OpenStreetMap location in the issue when possible.

## Licence

By contributing, you agree that your contribution is licensed under the MIT Licence in `LICENSE`.
