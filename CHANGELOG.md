# Changelog

## 1.17.0 - 2027-01-01

### Features
- **`animations: false`**: stops everything that moves in one card, its animations and its transitions, and keeps its states and its buttons. In YAML and in the visual editor, for the full card and the mini card. Nothing changes without it, and the reduced motion setting of the system still stops them everywhere.

## 1.16.0 - 2026-12-30

### Features
- **Fuel type**: the price also follows the vehicle's fuel with [Tankerkönig](https://www.home-assistant.io/integrations/tankerkoenig/), for stations in Germany. Choose any sensor of your station: the one of the vehicle's fuel is used (E10, E5 for SP95, diesel). The first time the exact fuel is chosen, the refuels already listed take the price of that fuel on their date, as far back as Home Assistant recorded it.
- **Fuel type**: the same with [Fuel Compare](https://github.com/italo-lombardi/Home-Assistant-FuelCompare), for stations in the United Kingdom, Ireland, Italy, Australia and many other countries (E10, unleaded for SP95, premium unleaded for SP98, diesel, LPG, E85).

### Fixes
- When Home Assistant starts, what was recorded before is read as soon as it is up, no longer a little later on a quiet installation
- **Card**: the last figures stay for 30 seconds when the integration reloads or Home Assistant restarts: the card no longer folds to its header and back, which made the page jump

### Performance
- **Card**: the header is measured once for the same title and width, not at every new figure: a third less work for each update on a phone or a wall tablet

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster. Nothing else changes.

## 1.15.0 - 2026-12-30

### Features
- **Fuel type**: petrol now comes in grades, SP95-E10, SP95 and SP98, next to diesel, LPG and E85. The fuel type also picks the price: with [Carburants France](https://github.com/juju35/ha-carburants-france), the sensor of the vehicle's fuel is used, at the same station (or the best price) as the sensor chosen, or the best price when no price is set. Vehicles left on "Petrol" keep the price sensor they have.
- **Past refuels**: the first time the exact fuel is chosen, the refuels already listed take the price of that fuel on their date, and the costs of the trips, the months and the total follow (except for a plug-in hybrid), as far back as the price is known. The `carburants_france.import_prices` action of Carburants France 1.25 brings back older prices: the refuels before the first recorded price then take the one of their date at the next reload.

### Performance
- The card shows faster the first time after an update, away from home above all: Home Assistant now sends the files of the integration compressed, 50 KB instead of 150 KB

## 1.14.0 - 2026-12-28

### Features
- **Header**: the vehicle of the picture can be yours, one of the 456 cars of the catalogue, in a factory paint or any other colour, picked in the visual editor (search, brands, paints) or in YAML (`model` and `paint`). The drawings are served by jsDelivr and loaded only when a car is chosen; without a choice nothing changes.

## 1.13.1 - 2026-12-27

### Fixes
- **Header**: the vehicle of the picture is a new, more detailed car, still green (electric), blue (fuel) or red (plug-in hybrid).

## 1.13.0 - 2026-12-22

### Features
- The illustrated header is redrawn, day and night: the mountains, a new car parked at the pump or plugged in at the charging station, blue on fuel, green electric, red for a plug-in hybrid.
- The tracking stays as it was, drawn a little larger: the last seven months, the average, the last refuel or charge, the tank or battery on the pump's screen; the car still drives by while the vehicle is driving.
- The picture fades in right of the text, whatever the length of the title and the width of the card.

## 1.12.0 - 2026-12-22

### Features
- Add detail to the car illustration in the illustrated header.

## 1.11.0 - 2026-12-13

### Features
- New icon, in the shared style of the ha-* integrations: a rounded tile in the colour of its family, a white pictogram that says what it does and a round badge for the detail (mdi:gauge + mdi:car).

## 1.10.7 - 2026-12-12

### Fixes
- Card translations: a card drawn while its language file was loading is redrawn in that language once it is in, even when it is not on the page then (masonry view, a view kept in cache, a cold start of the Home Assistant app), as is its visual editor. A language file that fails to load is fetched again a few times, and the language picked in Home Assistant is fetched at once, before the cards are drawn.
- Card buttons: the refuel / charge popup's Cancel and Save are outlined on a see-through face as on the other ha-* cards; its Fuel / Charge tabs are grey text, the active one underlined, instead of filled pills.

## 1.10.6 - 2026-12-05

### Fixes
- README animations: the driving header GIFs no longer show the position dot's pulse halo frozen mid-cycle; they now match their still screenshots.
- Screenshots are now reproducible (pseudo-element animations are frozen in the captures), and the Marketplace page hides the GitHub-only parts of the README.

## 1.10.5 - 2026-11-27

### Fixes
- The OK level uses the theme's success colour (green) instead of the primary colour, like on the other ha-* cards.

## 1.10.4 - 2026-11-24

### Maintenance
- The frontend sources (`vehicle-consumption-card.js`) are split into ES modules (`src/vehicle-consumption-card/`, translations one file per language), assembled at build by `scripts/build-frontend.mjs` into the same single files, which are no longer committed. No behaviour change.

## 1.10.3 - 2026-11-22

### Performance
- Card picker: the previews are back (`preview: true`), and light. Each card's preview is drawn only once it scrolls into view of Home Assistant's card picker, which otherwise builds the preview of every card at once: until then it holds Home Assistant's state (no render, no history request, no animation). On a dashboard or in the card editor the card is drawn as before.

## 1.10.2 - 2026-11-22

### Performance
- Card picker: the cards no longer ask Home Assistant for a live preview (`preview: false` in `window.customCards`). The picker drew every card at once (history requests, animations), which made the list slow to open; it now shows each card's description instead.

## 1.10.1 - 2026-11-21

### Fixes

- Lease: the pace of the projection no longer counts the month the tracking began in, which is partial (a vehicle added mid-contract got a projection too low for its first three months)
- Lease: removed in the options, its four sensors are removed too instead of staying as unavailable entities
- Card, lease curve: the point of today is placed from the contract's dates (it stood half a month back, and short of the end once the contract was over)

## 1.10.0 - 2026-11-20

### Features
- Lease mileage allowance: an optional last step of **Configure** takes the start, length and allowance of a lease (with the odometer at delivery and the price of an extra km). The integration follows the distance driven against the contract: distance left, ahead of or under the pro rata, distance a month to stay within, projection at the end at the pace of the last 3 complete months, and the cost of the overage. Four sensors (`lease_distance_left`, `lease_balance`, `lease_projected_distance`, `lease_overage_cost`) and a `lease` attribute on the main sensor; distances in miles with imperial units.
- Card: **Lease allowance** section (option `lease`, also in the visual editor) with a gauge of the distance driven against the allowance and a mark at the pro rata, switching to the curve of the allowance, the distance driven and the projection with a tap; the distance left, the distance a month to stay within and the cost of the overage under it; past the allowance, the distance over it in red instead of the distance left and the distance a month.

## 1.9.2 - 2026-11-20

### Fixes
- Card: a tap elsewhere on the page folds the open sections and the mini card's detail view back on iOS too (Safari and the companion app send no click for a tap on something that is not clickable): caught on the pointer, as on the other cards; keyboard clicks still count.
- Card: leaving the page (another view, a conditional card hidden) closes the refuel / charge popup without saving, folds the sections and brings the mini card back to its compact view; the card is drawn again in that state when it comes back.
- Card: a state update no longer makes the page jump. The card rewrote its whole content (stylesheet, scene, chart, gauges) on every change of its sensor, so its `<ha-card>` was created again and the status pill was measured before it had rendered (0 px), the banner animations restarted and the sections grid reflowed. The content is now patched in place, the buttons are listened once on the card, and the pill is measured again once a new `<ha-card>` has rendered.
- `log_service` refuses a negative `interval` (as its selector already did); `0` still turns the reminder off.
- README: the card options table has a **Card** column (both / mini), as on the other cards.

### Maintenance
- Tests for the detection of the sensors of an integration the card does not know (odometer, fuel, battery, with ranges, trip meters and counters left out).

## 1.9.1 - 2026-11-18

### Fixes
- Illustrated header: `auto` now follows the Home Assistant theme alone — a light theme keeps the day picture after sunset, a dark theme still shows the night one.

## 1.9.0 - 2026-11-17

### Features
- Animated illustrated header on the card and the mini card (90 px, over a road strip): a fuel pump (fuel, plug-in hybrid) or a charging station (electric) whose screen shows the tank or the battery, beside the tracking (the last 7 months' consumption with the average, the last refuel or charge worked out in amount and cost). The round icon takes the state colour (ok, driving, low, unavailable), a car drives by while driving, night after sunset or with Home Assistant's dark theme. New options `illustration` (`false` for the classic header) and `illustration_theme` (`auto`, `day`, `night`), also in the visual editor.
- Illustrated header: the average consumption is a pill after the title again (dot and value in the level's colour on a frosted tint, "Average" or "Driving" under the title). In both headers it is placed by measurement, in every language: on the title row right after the title only when the whole title and its whole label fit there, otherwise on its own line under the subtitle (cut to one line); only its dot when the banner has no room left above the road strip, when the label does not fit even alone, and on a card of 200 px or less. The header buttons (log a refuel or a charge, the mini card's expand / collapse) are 24 px frosted round buttons on one line at the banner's top right corner.
- Night picture with the dark theme even while the sun is up.
- Illustrated header: the pump or charging station and the chart move left of the header buttons, which no longer cover them (mini card compact and expanded, full card).

### Fixes
- The average consumption is no longer said twice (header pill and "Average" tile): the tile now gives the odometer, with the distance tracked under it, on the card and the mini card; the average comes back in it only when the pill keeps just its dot. A plug-in hybrid keeps its two averages (the pill gives one); without an odometer, the Average tile stays. Tiles get the common 12 px corners. Narrow card (6 columns): units wrap instead of being cut ("kWh/100 km"), the chart's period wraps under its title instead of running out of its box, and under 200 px the tile labels drop their icon instead of breaking words ("Odomet-er"); the chart box gets 12 px corners too.

## 1.8.0 - 2026-11-12

### Features
- `show_title` option (also in the visual editor) hides the header's title, for a card placed under a section heading of its own (asked in juju35/ha-vehicle-card#72).

## 1.7.1 - 2026-11-09

### Maintenance
- No code change: released again to check the installation from the Marketplace.

## 1.7.0 - 2026-11-09

### Features
- **Service reminder**: `vehicle_consumption.log_service` logs a service (at the current or a given odometer) and the distance to the next one; the new **Next service** sensor gives the distance left, negative once overdue, with the last service and the interval as attributes. Kept across restarts and through `reset_statistics`; `interval: 0` turns it off.
- **CSV export**: `vehicle_consumption.export` writes every trip, refuel and charge kept to a CSV file (in the configuration folder or `allowlist_external_dirs`, never a hidden folder), one row each with the same columns. Administrators only; returns the path and the number of rows.

## 1.6.0 - 2026-11-09

### Performance
- **Translations load on demand**: in the release zip, the frontend files keep English only (`vehicle-consumption-card.js` 118 KB → 70 KB) and each other language is its own `<file>.i18n.<lang>.js` file next to them, fetched the first time a card or the panel needs it. Home Assistant loads the card on every dashboard, so each page used to download and parse all 22 languages to use one. The cards and panel are defined once the page's language has arrived (a few milliseconds), so they render translated from the start.

### Maintenance
- The Marketplace now installs the release zip (`zip_release`), like the other ha-* integrations: the split files are only in it.
- The repository keeps every language in the sources: the release runs `scripts/split-frontend.mjs` before building the zip, and the Validate workflow checks the split on a copy (every table is rebuilt from the split files and compared).

## 1.5.0 - 2026-11-08

### What's new
- New mini card (`custom:vehicle-consumption-mini-card`): gauges, last trip and average, with a detail button that opens the full card.
- The card picker names and describes both cards in Home Assistant's language.
- The refuel popup is modal for assistive technology: Tab stays inside it and the focus goes back to the add button when it closes.

### Fixes
- In imperial units, the tank capacity, fixed fuel price and refuel threshold are typed in US gallons and per gallon (stored in litres), and a new vehicle defaults to imperial when Home Assistant uses US customary units.
- Switching the units option no longer changes the sensors' native units, which broke their long-term statistics: consumption, cost and CO₂ per distance stay metric with the imperial figure in attributes, and distances and volumes are shown in miles and gallons by Home Assistant.
- Short trips from a sensor in whole litres (Renault) no longer show 0 L and 0 € or a whole litre for 2 km: under 5 steps of the sensor, a trip's fuel or energy is estimated from its distance and the recent average consumption, marked `estimated` (≈ in the card); months and totals stay measured.

## 1.4.0 - 2026-11-08

### What's new
- New option *Units*: imperial shows miles, US gallons, mpg, mi/kWh and the cost and CO₂ per mile on the card, in the main sensor's attributes, in the trip ended event and in the consumption sensors (metric stays the default).
- The odometer given to `add_refuel` / `add_charge` is read in the unit of the vehicle's odometer sensor (miles for a car reporting miles), and the card's refuel popup takes gallons in imperial units.

### Fixes
- `vehicle_consumption_trip_ended` is fired once per trip with its final figures: it waits until an hourly odometer can no longer reopen the trip (65 minutes, or the trip gap if longer), instead of firing for each part of a drive.
- The main sensor no longer records its card data (trip, month, total, levels, prices, odometer, counts) in the history at every change.

## 1.3.0 - 2026-11-07

### What's new
- New event `vehicle_consumption_trip_ended`, fired when a trip closes, with its distance, fuel, energy, consumption, cost, CO₂ and duration, for automations (see the README).
- Diagnostics can be downloaded for a vehicle, with VINs, plates, GPS positions and account data redacted.

## 1.2.1 - 2026-11-07

### Security
- The `reset_statistics` and `import_history` actions, which wipe or rebuild a vehicle's tracked data, are now reserved to administrators: other users get an *Unauthorized* error. `add_refuel` and `add_charge` stay open to every user, so refuels and charges can still be logged from a dashboard.

## 1.2.0 - 2026-11-07

### What's new
- **CO₂**: new options *Fuel type* (petrol, diesel, LPG, E85: tailpipe CO₂ per litre burnt) and *Electricity CO₂* (g per kWh charged, 55 for the French grid by default). Every trip, month and the total carry `co2` (kg) and `co2_per_km` (g/km, from 5 km); new sensors **CO₂ of the trip**, **CO₂ this month** (kg, `TOTAL` reset each month) and **CO₂ per km** (g/km). The main sensor gets a `fuel_type` attribute.
- Card: the chart can show the CO₂ of each month (`chart_metric: co2`, kg), and the cost per km tile shows the CO₂ per km under it.

## 1.1.3 - 2026-11-04

### Documentation
- README: images and links use absolute URLs, so the screenshots, icons, badges and links display in HACS (relative paths broke there).
- README: screenshots get a display size, so cards no longer show oversized in HACS and on GitHub.

## 1.1.2 - 2026-11-04

### Fixes
- Cost: a price sensor going `unknown` or `unavailable` (a best-price sensor with no station for that fuel for a while) no longer leaves the fuel used meanwhile without a cost (trips at 0.00 €): its last price is used until it comes back, and kept across restarts. The fixed price is only used when the sensor never had a price.
- Card: the fuel and battery gauges were empty after a restart when the vehicle's sensors came back after the integration with the reading already tracked; they now follow every change of the sensors.

### Tests
- No more "Lingering timer" now and then on Home Assistant 2024.12: the background tasks of a test finish before Home Assistant stops.

## 1.1.1 - 2026-11-04

### Fixes
- Card: the monthly chart shows the value of every month again on a phone, not only the current month's. The values are shown on every bar as long as they fit (down to 8 px), and only on the current month on very narrow cards.

## 1.1.0 - 2026-11-04

### What's new
- A year of history: trips, refuels and charges are kept for 365 days instead of the last 20 (months still for 24 months). The attributes keep listing the newest 20, with `trip_count`, `refuel_count` and `charge_count` for the whole year, shown as the section counts of the card.
- The days of the last 365 that are not counted yet are added from the recorder's history at every start of Home Assistant and every reload of the vehicle: what came before the tracking started (an import over 60 days included) is replayed and added before the tracked figures, which stay exactly as they are. Each period is read once.
- The history import (on its own when a vehicle is added, and the `import_history` action) now covers 365 days by default (60 before).

## 1.0.2 - 2026-11-04

### What's new
- Added Romanian, Danish, Swedish, Bulgarian, Russian, Ukrainian, Hungarian, Slovak, Czech, Slovenian, Latvian and Greek translations: `ro`, `da`, `sv`, `bg`, `ru`, `uk`, `hu`, `sk`, `cs`, `sl`, `lv` and `el` for the setup and options, the entities, the actions and the card with its visual editor.

## 1.0.1 - 2026-11-02

### Fixes
- Trips: a drive is no longer split into several trips when the vehicle's odometer is only reported every hour or so (Renault, polled cloud APIs). A reading that comes after the trip gap goes on with the last trip when the distance it adds left no time for a stop as long as the trip gap (at most 130 km/h on average): 88 km reported an hour after the last reading continue the trip, 12 km start a new one.
- Card: the trip being driven is listed first in "Recent trips", marked "Driving": a trip only joined the list once the trip gap had passed without the odometer moving, so the last drive seemed missing for a while.

## 1.0.0 - 2026-11-02

First stable release. No change since 0.2.5.

## 0.2.5 - 2026-11-01

### Fixes
- History import no longer wipes what was tracked. With the vehicle's sensors excluded from the recorder (or nothing recorded for them), the one-off re-import after updating from 0.2.0 / 0.2.1 reset the totals, months and trips to zero; it now leaves them as they are. When the recorder starts after the tracking did (and with the `import_history` action over a few `days`), the months it does not cover from their first day keep their figures, trips, refuels and charges, and the total adds them up.
- History import (the one-off re-import and the `import_history` action) never replaces tracked figures with a partial history either: it changes nothing when the odometer or a fuel / battery sensor has no usable recorded reading (excluded from the recorder, only `unavailable`, new or just changed) or is no longer recorded; it only replays the months that every counting source covers from their first day, also when one of them was recorded from before the tracking started; and when the replay still has less distance, fuel, energy or cost than tracked (a gap in the recorder, or a price sensor excluded from the recorder and not available yet: no cost), everything stays as tracked and a warning is logged.
- History import from the hourly statistics (beyond the 10 days of recorded states, or with the `import_history` action) no longer counts the last hour of a month twice when that month keeps its tracked figures and the next one is replayed: a drive on the last evening of the month was added to both months, and its trip listed twice. This also holds in time zones with a half-hour or quarter-hour offset (India, Iran, Nepal, Newfoundland, South Australia...), where the UTC hour across midnight was counted in full in the next month, and for a fuel or battery sensor whose statistics are hourly means: such an hour is now shared between the two months in proportion. When a counting sensor was only recorded after the tracking started, the months before it, those in the hourly statistics included, keep their tracked figures. When every counting sensor was recorded from before the tracking, the import rebuilds every month from the history: the total is exact, and a month start inside a shared hour may move up to what was driven or used in that hour from one month to the next.
- History import no longer lists a drive across the end of a month twice when the odometer was only recorded from the middle of it (Home Assistant restarted during the drive).
- History import never shortens the trip being driven: when a sensor was recorded only from the middle of it (Home Assistant restarted during the drive), the trip keeps its start and distance as tracked.
- Setup: the sensors step says "Sensors found automatically: 2" instead of "1 sensors were found".
- Card: on a narrow column, the vehicle name stays visible: the average consumption pill keeps its whole value while it fits, then tightens the header spacing, then shows only its coloured dot (the value stays in its tooltip), never a cut value: the fit is measured on the value itself, so a kWh/100 km value or a driving title also keeps it whole as long as there is room, and a wider card never shows less than a narrower one. The card now takes at least 8 of the 12 columns of a section (6 cut the values on a phone). The KPI tiles put the unit under the value and wrap long labels instead of cutting them.
- Card: the trips of a plug-in hybrid show one consumption a line, so the date and distance no longer disappear and the values no longer overflow the card.
- Card: the monthly chart is drawn at the card's width, so its month names and values keep a readable size on a narrow card. It is redrawn at the next frame after a resize, so the browser no longer logs "ResizeObserver loop completed with undelivered notifications" at each load.
- Card: coloured texts (the average pill, a low tank or battery, refuels logged by hand, the current month of the chart, the add popup) are darker in light themes and lighter in dark ones, for a readable contrast.
- Card: an unavailable sensor (Home Assistant starting, the integration reloading) or a wrong `entity` now says so, with the sensor, instead of "Not set up", also when the card picks the vehicle on its own (no `entity`).
- Card: in a layout-card, a grid card column sized `auto` or any parent sized by its content, the card no longer collapses to a thin strip, and it still shrinks in a `1fr` column without overflowing, also when a wrapper (a `div`, the dashboard's card container) sits between the grid and the card.
- Card: the refuel / charge popup puts the cursor in the amount without scrolling the dashboard when the card redraws; opened from the keyboard with the card scrolled out of view, it is brought into view.
- Card: the trips, refuels and charges counters read "5/6" when only the last 5 rows are listed.
- Card: times follow Home Assistant's 12 / 24-hour setting.
- Card editor: "Chart shows" and "Months in the chart" are hidden while the chart is turned off.

## 0.2.4 - 2026-11-01

### What's new
- Added Italian, Dutch, European Portuguese and Polish translations: `it`, `nl`, `pt` and `pl` for the setup and options, the entities, the actions and the card with its visual editor. Brazilian Portuguese: `pt-BR` uses the European Portuguese texts, in the integration as in the card.

### Changes
- Card: the header badge is now a gauge (`mdi:gauge-low`), the icon of the projects site, for every vehicle; its colour still follows the state (driving, low level, not available). It replaced a car icon that changed with the vehicle type.

## 0.2.3 - 2026-11-01

### What's new
- Added Serbian (Cyrillic and Latin) translations: `sr` and `sr-Latn` for the setup and options, the entities, the actions and the card with its visual editor. The card follows Home Assistant's language (Serbian in Latin script when Home Assistant is set to `sr-Latn`) or its `language` option; month names follow the script.

## 0.2.2

### Fixes
- History import: a fuel or battery level in % set next to the fuel quantity or battery energy sensor (the default for Renault, Tesla, Kia, Stellantis, MG, BMW and others) no longer adds fake refuels or charges and inflates the consumption. The level is now only shown, the quantity does the counting, and a level without statistics no longer prevents the hourly replay.
- The same sensor can no longer be picked for two sources (such as the fuel quantity and the fuel level); a vehicle already set up that way shows the level from the quantity correctly.
- Vehicles imported with 0.2.0 or 0.2.1 have their history imported again once after the update, so the fixes of 0.2.1 and 0.2.2 apply to it; refuels and charges logged by hand are kept.
- The fuel or battery level shown on the card now follows its sensor when only the level changes.

## 0.2.1

### Fixes
- History import: trips found in the hourly statistics no longer show 0.0 L/100 km (or kWh/100 km) when the fuel or battery level is a sensor in % (Tesla, Kia, Toyota, Volkswagen, Renault battery and most others). Its hourly mean is now used, and the hours are only replayed once the odometer and every fuel or battery sensor have statistics, so a level without statistics no longer leaves trips with nothing used.
- History import: a price sensor that did not change during the imported days now prices them (its value when the period starts, else the first one recorded); the trips, months and refuels of the import were left without a cost, or at the fixed price. The hourly mean of a price sensor is used before the recorded states too.

## 0.2.0

### What's new
- History import: when a vehicle is added, the trips, refuels, charges and months of the last 60 days are rebuilt from what Home Assistant recorded of its sensors: the recorded states where the recorder still has them (10 days by default), the hourly long-term statistics before, at the prices of then when a price sensor is used. The new `vehicle_consumption.import_history` action does it again on demand, over the number of days you choose (up to 730); refuels and charges logged by hand are kept. A vehicle added with 0.1.0 is imported once after the update.

## 0.1.0

First public release.

### What's new
- Vehicle Consumption integration: one entry per vehicle, set up from its device. The odometer and the fuel and battery sensors are detected automatically from the sensor keys of 26 integrations (Renault, Tesla Fleet, Teslemetry, Tessie, Kia/Hyundai, BMW Connected Drive, BMW CarData, BavarianData, MercedesME, Toyota, Volvo, Volvo Cars, Polestar, Volkswagen Car-Net, Volkswagen We Connect ID, Audi connect, MySkoda, SEAT Connect, CUPRA We Connect, Stellantis, FordPass, Nissan Leaf, MG SAIC, BYD, WiCAN, OVMS), from their names and units for any other vehicle, or picked by hand; miles, metres, US gallons, Wh, kJ and MJ are converted.
- Fuel, electric and plug-in hybrid vehicles: fuel used (L) and energy used (kWh) are worked out from the level changes, refuels and charges are detected on their own, small level jitters are ignored.
- Trips: each trip starts when the odometer moves and ends after a gap without driving (30 minutes by default), with its distance, consumption and cost.
- Consumption in L/100 km and kWh/100 km for the last trip, the current month and on average; distance, fuel and energy used and cost of the month; cost per km; last refuel and last charge. Prices from a sensor (such as [ha-carburants-france](https://github.com/juju35/ha-carburants-france)) or fixed.
- Home charger support: the energy counter of an evcc, Easee, Zaptec, Wallbox or Ohme charger (or any energy sensor) is detected and measures home charges at the charger, losses included; total and session counters both work, and a home charge is never counted twice with the battery rise. Charges away from home are still detected from the battery.
- History kept across restarts: the last 24 months, 20 trips, 20 refuels and 20 charges.
- `vehicle_consumption.add_refuel` and `vehicle_consumption.add_charge` actions to log a refuel or a charge by hand (from an automation, say), and `vehicle_consumption.reset_statistics`.
- Vehicle Consumption card, bundled with the integration and added to the dashboard resources automatically: fuel and battery gauges, trip / month / average / cost per km tiles, monthly chart of consumption, distance or cost, recent trips and refuels or charges, a dot while driving, and a popup to log a refuel or a charge; visual editor that lists your vehicles automatically.
- English, French, German and Spanish.
