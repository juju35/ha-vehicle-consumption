# ha-vehicle-consumption

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-vehicle-consumption/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-vehicle-consumption/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-vehicle-consumption/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-vehicle-consumption/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-vehicle-consumption/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-vehicle-consumption/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-vehicle-consumption)](https://github.com/juju35/ha-vehicle-consumption/releases/latest)
[![jsDelivr](https://data.jsdelivr.com/v1/package/gh/juju35/vehicle-images/badge)](https://www.jsdelivr.com/package/gh/juju35/vehicle-images)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-vehicle-consumption/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/custom_components/vehicle_consumption/brand/icon.png" alt="Vehicle Consumption" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-vehicle-consumption">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

Home Assistant integration that turns your car's own sensors into a **fuel and energy logbook**: consumption in **L/100 km or kWh/100 km** per trip, per month and on average, **refuels and charges detected on their own**, and what driving **costs you per kilometre**. Fuel, electric and plug-in hybrid vehicles alike.

It comes with a **Lovelace card** showing the tank and battery gauges, the key figures, a monthly chart and your recent trips and refuels.

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-vehicle-consumption&category=integration)

| Fuel car | Electric car |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/card-fuel.png" alt="Vehicle Consumption card, fuel car" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/card-ev.png" alt="Vehicle Consumption card, electric car" width="400"> |

## Features

- **One entry per vehicle**, set up from its device: the odometer and the fuel and battery sensors are **detected automatically**, or you pick them yourself
- **Fuel, electric and plug-in hybrid**: fuel used (L) and energy used (kWh) worked out from the level changes; miles, US gallons and Wh converted
- **Refuels and charges detected** when the level jumps up (3 L / 1 kWh by default), small sensor jitters ignored
- **Trips**: a trip starts when the odometer moves and ends after a gap without driving (30 minutes by default), with its distance, consumption and cost
- **Consumption** in L/100 km and kWh/100 km for the last trip, the current month and on average
- **Cost**: fuel and electricity prices from a sensor (such as [ha-carburants-france](https://github.com/juju35/ha-carburants-france), [Tankerkönig](https://www.home-assistant.io/integrations/tankerkoenig/) or [Fuel Compare](https://github.com/italo-lombardi/Home-Assistant-FuelCompare)) or fixed; cost of the month and **cost per km**
- **CO₂**: the CO₂ of the fuel burnt (by fuel type: petrol, diesel, LPG, E85) and of the energy charged (grid factor in g/kWh, French grid by default), per trip, per month and per km
- **History** kept across restarts: the last 24 months, and every trip, refuel and charge of the last 365 days, rebuilt from the recorder for the days the tracking does not cover yet
- **Actions** to log a refuel or a charge by hand (`add_refuel`, `add_charge`) to start over (`reset_statistics`) or to rebuild everything from the recorded history (`import_history`)
- **Service reminder**: log a service with its interval (`log_service`), and the **Next service** sensor counts the distance left, negative once overdue
- **Lease mileage allowance** (optional): give the start, length and allowance of a lease and follow the distance driven against the contract: ahead of or under the pro rata, distance left, distance a month to stay within, projection at the end at the recent pace and cost of the overage
- **CSV export** of every trip, refuel and charge kept (`export`), for a spreadsheet
- **Lovelace card bundled with the integration**, added automatically to the dashboard resources (nothing to add by hand): an animated illustrated header (the vehicle at its fuel pump or charging station, day and night), fuel and battery gauges, trip / month / average / cost per km tiles, monthly chart (consumption, distance, cost or CO₂), CO₂ per km under the cost per km, recent trips and refuels or charges, a pulsing dot while driving, a popup to log a refuel or a charge; visual editor
- UI setup, no YAML; English, French, German, Spanish, Italian, Dutch, Portuguese, Polish, Romanian, Danish, Swedish, Bulgarian, Russian, Ukrainian, Hungarian, Slovak, Czech, Slovenian, Latvian, Greek and Serbian (Cyrillic and Latin)

## Supported integrations

The odometer and the fuel and battery sensors of these integrations are **detected from their own sensor keys**, read from each integration's source code. The setup form comes prefilled; check it and change what you want.

| Brand | Integration | Odometer | Fuel | Battery |
|---|---|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/renault.png" alt="" width="16">&nbsp;<img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/dacia.svg" alt="" width="16"> Renault, Dacia, Alpine | [Renault](https://www.home-assistant.io/integrations/renault/) (official) | ✓ | litres | kWh, % |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/tesla.png" alt="" width="16"> Tesla | [Tesla Fleet](https://www.home-assistant.io/integrations/tesla_fleet/), [Teslemetry](https://www.home-assistant.io/integrations/teslemetry/), [Tessie](https://www.home-assistant.io/integrations/tessie/) (official) | ✓ ¹ | — | kWh ², % |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/kia.svg" alt="" width="16">&nbsp;<img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/hyundai.svg" alt="" width="16"> Kia, Hyundai, Genesis | [Kia Connect / Hyundai Bluelink](https://github.com/Hyundai-Kia-Connect/kia_uvo) (Marketplace) | ✓ | % | kWh, % |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/bmw.svg" alt="" width="16">&nbsp;<img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/mini.svg" alt="" width="16"> BMW, Mini | [BMW Connected Drive](https://www.home-assistant.io/integrations/bmw_connected_drive/) (official until 2026.3), [BMW CarData](https://github.com/kvanbiesen/bmw-cardata-ha), [BavarianData](https://github.com/JustChr/BavarianData) (Marketplace) | ✓ | litres, % | % |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/mercedes.svg" alt="" width="16">&nbsp;<img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/smart.svg" alt="" width="16"> Mercedes-Benz, smart | [MercedesME 2020](https://github.com/ReneNulschDE/mbapi2020) (Marketplace) | ✓ | % | % |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/toyota.svg" alt="" width="16"> Toyota, Lexus | [Toyota](https://github.com/pytoyoda/ha_toyota) (Marketplace) | ✓ | % | % |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/volvo.svg" alt="" width="16"> Volvo | [Volvo](https://www.home-assistant.io/integrations/volvo/) (official), [Volvo Cars](https://github.com/thomasddn/ha-volvo-cars) (Marketplace, former) | ✓ | litres | % |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/polestar.svg" alt="" width="16"> Polestar | [Polestar API](https://github.com/pypolestar/polestar_api) (Marketplace) | ✓ | — | % |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/volkswagen.svg" alt="" width="16"> Volkswagen | [Volkswagen Car-Net](https://github.com/robinostlund/homeassistant-volkswagencarnet), [Volkswagen We Connect ID](https://github.com/mitch-dc/volkswagen_we_connect_id) (Marketplace) | ✓ | % | % |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/audi.svg" alt="" width="16"> Audi | [Audi connect](https://github.com/audiconnect/audi_connect_ha) (Marketplace) | ✓ | % | % |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/skoda.svg" alt="" width="16"> Škoda | [MySkoda](https://github.com/skodaconnect/homeassistant-myskoda) (Marketplace) | ✓ | % | % |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/seat.svg" alt="" width="16">&nbsp;<img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/cupra.svg" alt="" width="16"> SEAT, CUPRA | [SEAT Connect](https://github.com/Farfar/homeassistant-seatconnect), [CUPRA We Connect](https://github.com/daernsinstantfortress/cupra_we_connect) (Marketplace) | ✓ | % | % |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/peugeot.svg" alt="" width="16">&nbsp;<img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/citroen.svg" alt="" width="16">&nbsp;<img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/opel.svg" alt="" width="16">&nbsp;<img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/fiat.svg" alt="" width="16"> Peugeot, Citroën, DS, Opel, Fiat, Jeep, Alfa Romeo | [Stellantis Vehicles](https://github.com/andreadegiovine/homeassistant-stellantis-vehicles) (Marketplace) | ✓ | % | kWh, % |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/ford.svg" alt="" width="16"> Ford | [FordPass](https://github.com/itchannel/fordpass-ha) (Marketplace) | ✓ | % ³ | — |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/nissan.svg" alt="" width="16"> Nissan | [Nissan Leaf](https://www.home-assistant.io/integrations/nissan_leaf/) (official) | — ⁴ | — | % |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/mg.svg" alt="" width="16"> MG | [MG SAIC](https://github.com/ad-ha/mg-saic-ha) (Marketplace) | ✓ | % | kWh, % |
| BYD | [BYD Vehicle](https://github.com/jkaberg/hass-byd-vehicle) (Marketplace) | ✓ | % | % |
| Any (OBD-II) | [WiCAN](https://github.com/jay-oswald/ha-wican), [OVMS](https://github.com/ovms-hass/ovms-home-assistant) (Marketplace) | ✓ | litres, % ⁵ | % |

¹ Disabled by default in Tesla Fleet and Teslemetry: enable the *Odometer* entity first. ² Teslemetry and Tessie. ³ On an electric Ford, FordPass reports the battery level there. ⁴ The Leaf integration has no odometer: pick one from another source. ⁵ WiCAN, depending on the vehicle profile.

The **fuel price** comes from any sensor. With these integrations, it also follows the vehicle's fuel type (see [How it works](#how-it-works)):

| Fuel prices | Integration | Fuels |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-carburants-france/main/custom_components/carburants_france/brand/icon.png" alt="" width="16"> Carburants France | [ha-carburants-france](https://github.com/juju35/ha-carburants-france) (Marketplace) | SP95-E10, SP95, SP98, diesel, LPG, E85 |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/tankerkoenig.png" alt="" width="16"> Tankerkönig (Germany) | [Tankerkönig](https://www.home-assistant.io/integrations/tankerkoenig/) (official) | E10, E5 (`sp95`), diesel |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/images/fuel-compare.png" alt="" width="16"> Fuel Compare (about forty sources, from the United Kingdom to Australia) | [Fuel Compare](https://github.com/italo-lombardi/Home-Assistant-FuelCompare) (Marketplace) | E10 (else unleaded), unleaded (`sp95`), premium unleaded (`sp98`), diesel, LPG, E85 |

**Any other vehicle integration** works too, as long as its device has an **odometer** plus **fuel** sensors (litres or gallons, or a level in %) and/or **battery** sensors (kWh, or a level in %): they are recognised from their names, units and device classes, or picked by hand. Units are converted (miles and metres to km, US gallons to litres, Wh, kJ and MJ to kWh). A level in % needs the tank or battery capacity to be turned into litres or kWh. The setup starts from the vehicle's device, so sensors without one (Torque) cannot be used.

### Home chargers

For an electric or plug-in hybrid car, the energy counter of your home charger is found automatically (it is another device) and measures home charges at the charger, losses included:

- **evcc** ([Marketplace, `evcc_intg`](https://github.com/marq24/ha-evcc)): *Charged (Total)* of the loadpoint, else *Session energy* / *Charge energy*
- **Easee** ([Marketplace](https://github.com/fondberg/easee_hass)): *Lifetime energy*, else *Session energy*
- **Zaptec** ([Marketplace](https://github.com/custom-components/zaptec)): *Energy meter*, else *Session total charge*
- **Wallbox** ([official integration](https://www.home-assistant.io/integrations/wallbox/)): *Added energy*
- **Ohme** ([official integration](https://www.home-assistant.io/integrations/ohme/)): *Energy* (Home Assistant before 2026.7)

Any other energy sensor (kWh or Wh) that counts what the charger delivers works too, picked by hand: a total counter or a session counter that goes back to 0.

## Prerequisites

- Home Assistant 2024.12 or newer
- A vehicle integration with an odometer and at least one fuel or battery sensor

## Installation

<!-- ha-marketplace:exclude-start -->
### Via the Marketplace (recommended)

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-vehicle-consumption&category=integration)

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-vehicle-consumption` — Type: **Integration**
3. Open **Vehicle Consumption** and click **Install**
4. Restart Home Assistant

### Manual

1. Download `vehicle_consumption.zip` from the [latest release](https://github.com/juju35/ha-vehicle-consumption/releases/latest)
2. Unzip it into `/config/custom_components/vehicle_consumption/`
3. Restart Home Assistant
<!-- ha-marketplace:exclude-end -->

### Removal

Remove each vehicle from **Settings → Devices & services**: its stored history is deleted with it, and the card resource is removed with the last one. Then uninstall the repository in **Settings → Marketplace**.

## Configuration

**Settings → Devices & services → Add integration → Vehicle Consumption**, once per vehicle:

1. Pick the **vehicle** (its device from the car integration) and give it a name
2. Check the **sensors**: the odometer and the fuel and battery sensors found on the device are filled in; change or complete them if needed
3. Set the **prices** (a price sensor, such as a station of [ha-carburants-france](https://github.com/juju35/ha-carburants-france), [Tankerkönig](https://www.home-assistant.io/integrations/tankerkoenig/) or [Fuel Compare](https://github.com/italo-lombardi/Home-Assistant-FuelCompare), or a fixed price)

Everything can be changed later with **Configure**, which also holds the trip and refuel/charge thresholds and, last, the optional **lease mileage allowance**.

| Option | Default | Description |
|---|---|---|
| Odometer | Detected | Total distance sensor (km or mi), required |
| Fuel quantity | Detected | Fuel left in the tank (L or gal) |
| Fuel level | Detected | Fuel left in % (needs the tank capacity) |
| Battery energy | Detected | Energy left in the battery (kWh or Wh) |
| Battery level | Detected | Battery level in % (needs the battery capacity) |
| Tank capacity | — | Litres (US gallons in imperial units), to turn a fuel level in % into litres |
| Usable battery capacity | — | Usable kWh, to turn a battery level in % into kWh |
| Charger energy | Detected | Energy counter of your home charger (total or per session, kWh); needs a battery sensor. Home charges are measured at the charger, losses included |
| Fuel price sensor | — | Sensor giving the price per litre (wins over the fixed price) |
| Fixed fuel price | — | Price per litre (per US gallon in imperial units), when there is no price sensor |
| Electricity price sensor | — | Sensor giving the price per kWh (wins over the fixed price) |
| Fixed electricity price | — | Price per kWh, when there is no price sensor |
| Fuel type | `petrol` | `petrol` (any grade), `e10` (SP95-E10), `sp95`, `sp98`, `diesel`, `lpg` or `e85`. Picks the price sensor of that fuel in ha-carburants-france, Tankerkönig or Fuel Compare (see [How it works](#how-it-works)) and gives the kg of CO₂ per litre burnt (2.31 for every petrol, 2.68, 1.66, 1.61) |
| Electricity CO₂ | `55` g/kWh | Grams of CO₂ per kWh charged: about 55 for the French grid, 380 for the German one; set your supplier's figure |
| Units | `metric` (`imperial` when Home Assistant uses US customary units) | `metric` (km, L, L/100 km, kWh/100 km) or `imperial` (miles, US gallons, mpg, mi/kWh, cost and CO₂ per mile): the units of the card, of the main sensor's attributes and of the `vehicle_consumption_trip_ended` event. The sensors never change their native unit, so their long-term statistics stay valid when the option changes: the distance and volume sensors are in km and L and shown in mi and gal in imperial units (Home Assistant converts them; a unit set in the entity's settings still wins); the consumption, cost per distance and CO₂ per distance sensors stay in L/100 km, kWh/100 km, per km and g/km, with the imperial figure in their `imperial_value` and `imperial_unit` attributes. The tank capacity, fixed fuel price and refuel threshold are typed in the units shown in the form (gal and per gal in imperial units). Everything is tracked and stored in km, L and kWh, so the option can be changed at any time |
| End of trip after | `30` min | Minutes without the odometer moving that end a trip |
| Refuel threshold | `3` L | A rise of at least this much fuel is a refuel (in US gallons in imperial units) |
| Charge threshold | `1` kWh | A rise of at least this much energy is a charge |
| Contract start | — | Lease (Configure, last step): the day the vehicle was delivered. The start, length and allowance go together; leave all three empty for no lease |
| Length | — | Length of the lease, in months |
| Allowance | — | Distance allowed for the whole lease (km, or mi in imperial units) |
| Odometer at delivery | `0` | Odometer reading when the lease started |
| Price of an extra distance unit | — | What each km (mi) over the allowance costs at the end: gives the cost of the overage |

At least one fuel or battery sensor is needed. A vehicle with only fuel sensors is tracked as **fuel**, with only battery sensors as **electric**, with both as **plug-in hybrid**.

### Entities

One device per vehicle; the entities only exist when they make sense for it (`fuel_*` with fuel sensors, `energy_*` with battery sensors). For a vehicle named *My car*:

| Entity | Description |
|---|---|
| `sensor.my_car_consumption` | Average consumption (L/100 km, or kWh/100 km for an electric car). Its attributes carry everything the card shows: `vehicle`, `entry_id`, `kind`, `currency`, `units`, `odometer_unit` (the odometer sensor's unit), current levels and prices, `driving`, `trip`, `month`, `total`, `months`, `trips`, `refuels`, `charges`. The card data that changes with every reading (levels, prices, odometer, trip, month, total, lists and counts) is not recorded in the history: the figures have sensors of their own |
| `sensor.my_car_fuel_consumption_trip`, `sensor.my_car_fuel_consumption_this_month`, `sensor.my_car_average_fuel_consumption` | Fuel consumption of the last trip, this month and on average (L/100 km; in imperial units, mpg in the `imperial_value` attribute) |
| `sensor.my_car_energy_consumption_trip`, `sensor.my_car_energy_consumption_this_month`, `sensor.my_car_average_energy_consumption` | Energy consumption of the last trip, this month and on average (kWh/100 km; in imperial units, mi/kWh in the `imperial_value` attribute) |
| `sensor.my_car_trip_distance`, `sensor.my_car_distance_this_month` | Distance of the last trip and this month (km) |
| `sensor.my_car_fuel_used_this_month` | Fuel used this month (L) |
| `sensor.my_car_energy_used_this_month` | Energy used this month (kWh) |
| `sensor.my_car_cost_this_month` | Cost of the fuel and energy used this month |
| `sensor.my_car_cost_per_km` | Cost per kilometre, on average (per mile in the `imperial_value` attribute in imperial units) |
| `sensor.my_car_co2_of_the_trip`, `sensor.my_car_co2_this_month` | CO₂ of the last trip and of this month (kg) |
| `sensor.my_car_co2_per_km` | CO₂ per kilometre, on average (g/km; g/mi in the `imperial_value` attribute in imperial units) |
| `sensor.my_car_last_refuel` | Time of the last refuel; attributes `liters`, `cost`, `odometer`, `source` (`auto` or `manual`) |
| `sensor.my_car_lease_distance_left`, `sensor.my_car_lease_balance`, `sensor.my_car_lease_projected_distance`, `sensor.my_car_lease_overage_cost` | Only with a lease: distance left in the allowance, distance ahead of the pro rata (negative under it), distance projected at the end of the contract at the pace of the last 3 complete months tracked (the month the tracking began in is partial and not counted; else the average since the start), and the cost of the distance over the allowance at that pace. The main sensor's `lease` attribute carries them all for the card (`start`, `end`, `months`, `month`, `ended`, `allowance`, `driven`, `prorata`, `balance`, `remaining`, `per_month_left`, `pace`, `projected`, `overage`, `extra_price`, `overage_cost`) |
| `sensor.my_car_last_charge` | Time of the last charge; attributes `energy`, `cost`, `odometer`, `source` (`auto`, `charger` or `manual`) |

### Actions

#### `vehicle_consumption.add_refuel`

Logs a refuel by hand: it shows up in the card's refuels with source `manual`. Consumption still comes from the sensors, so a manual refuel does not change it. Fields: `config_entry_id` (the vehicle, required), `liters` (required), `cost` (total), `price` (per litre), `odometer` (in the unit of the odometer sensor: miles for a car that reports miles; the last reading when left out).

```yaml
action: vehicle_consumption.add_refuel
data:
  config_entry_id: 01JC0EXAMPLE0000000000000
  liters: 42.5
  cost: 74.80
```

For example from an automation, when a fuel card notification or a script tells you what you paid:

```yaml
triggers:
  - trigger: event
    event_type: fuel_receipt
actions:
  - action: vehicle_consumption.add_refuel
    data:
      config_entry_id: 01JC0EXAMPLE0000000000000
      liters: "{{ trigger.event.data.liters }}"
      price: "{{ trigger.event.data.price }}"
      odometer: "{{ states('sensor.my_car_mileage') | float(0) }}"
```

#### `vehicle_consumption.add_charge`

Same for a charge: `config_entry_id`, `energy` (kWh, required), `cost`, `price` (per kWh), `odometer`.

```yaml
action: vehicle_consumption.add_charge
data:
  config_entry_id: 01JC0EXAMPLE0000000000000
  energy: 31.2
  price: 0.2516
```

#### `vehicle_consumption.log_service`

Logs a service done on the vehicle, at `odometer` (the odometer sensor's unit; the current reading when left out), with `interval`, the distance to the next one (the odometer sensor's unit; the one logged before when left out, `0` turns the reminder off). The **Next service** sensor (`sensor.<vehicle>_next_service`) then gives the distance left, negative once overdue, with `last_service`, `last_service_odometer`, `interval` and `overdue` as attributes. Kept across restarts and through `reset_statistics`. Open to every user, like a refuel.

```yaml
action: vehicle_consumption.log_service
data:
  config_entry_id: 01JC0EXAMPLE0000000000000
  interval: 15000
```

A reminder 500 km before:

```yaml
triggers:
  - trigger: numeric_state
    entity_id: sensor.my_car_next_service
    below: 500
actions:
  - action: notify.mobile_app_phone
    data:
      message: "Service due in {{ states('sensor.my_car_next_service') | int }} km"
```

#### `vehicle_consumption.export`

Writes every trip, refuel and charge kept (the last 365 days) to a CSV file, newest first, in the units chosen: one row each with `type` (`trip`, `refuel`, `charge`), `start`, `end`, `distance`, `fuel`, `energy`, `liters`, `cost`, `price`, `odometer`, the consumptions, `co2`, `source` and `estimated`. `path` is optional: `vehicle_consumption_<vehicle>.csv` in the configuration folder by default; a relative path is inside the configuration folder, an absolute one must be in the configuration folder or in `allowlist_external_dirs`; it must end in `.csv`, and hidden folders such as `.storage` are refused. Returns the path and the number of rows. Administrators only.

```yaml
action: vehicle_consumption.export
data:
  config_entry_id: 01JC0EXAMPLE0000000000000
  path: exports/car.csv
response_variable: result  # {"path": "/config/exports/car.csv", "rows": 412}
```

#### `vehicle_consumption.reset_statistics`

Clears the trips, months, refuels, charges and totals of a vehicle and starts over. Administrators only.

```yaml
action: vehicle_consumption.reset_statistics
data:
  config_entry_id: 01JC0EXAMPLE0000000000000
```

#### `vehicle_consumption.import_history`

Administrators only. Rebuilds the trips, months, refuels and charges of a vehicle from what Home Assistant recorded of its sensors over the last `days` (365 by default, up to 730). The [recorder](https://www.home-assistant.io/integrations/recorder/)'s states are used where it still has them (10 days by default); before them, the hourly long-term statistics of the sensors stand in (kept for good for sensors with a state class: the hourly state of a mileage or a fuel quantity, the hourly mean of a level in % or a price), so older trips are found to the hour (each hour counts in its own month: the hour before midnight on the last day of a month stays in that month; with a half-hour or quarter-hour offset, as in India, Iran, Nepal, Newfoundland or South Australia, the hour across that midnight is shared between the two months in proportion, and so is the hour across midnight for a level whose statistics are hourly means). The total is always exact. When a counting sensor was only recorded after the tracking started, the import keeps the months before it as tracked, those in the hourly statistics included; when every counting sensor was recorded from before the tracking, the import rebuilds every month from the history, and a month start that falls inside such a shared hour may then move up to what was driven or used in that hour from one month to the next. Those hours are only used once the odometer and every fuel or battery sensor that does the counting have statistics: a level without a state class has none, and the import then starts with the recorded states. Refuels and charges logged by hand are kept. It runs on its own once, over 365 days, when the vehicle is added, so the card is filled from the first day.

At every start of Home Assistant and every reload of the vehicle, the days of the last 365 that are not counted yet (before the tracking started, an import over fewer days included) are read from the history and added before the tracked figures, which stay exactly as they are; each period is read once.

An import never replaces what was tracked with less:

- **A source missing from the history**: when the odometer or a fuel or battery sensor that does the counting has no usable recorded reading (excluded from the recorder, only `unavailable` or `unknown`, new or just changed), the import changes nothing.
- **A source no longer recorded**: when a source's current reading is not its last recorded one (excluded from the recorder since), the import changes nothing, as long as something is already tracked.
- **Partly covered months**: the replay only stands in from the month after the one where *every* counting source has its first recorded reading; the months before keep their trips, figures, refuels and charges as tracked, even when one source was recorded from before the tracking started (a source first recorded within 5 minutes of the tracking start, the same poll, covers it). When every source was recorded from before the tracking started, the replay stands in for all of it.
- **Less than tracked**: if the replay still ends with less distance (by more than 1 km), fuel or energy (by more than 1 L / kWh and 5 %) than tracked, in total, in any month, in the trips or in the trip being driven (a sensor recorded only from the middle of it), the recorder has a gap: everything stays as tracked and a warning is logged. The same goes for the cost: a tracked cost is never replaced by none (a price sensor excluded from the recorder and not available yet when the import runs) nor by less (by more than 1 and 5 %).

The charger counter is optional and is not required for an import.

```yaml
action: vehicle_consumption.import_history
data:
  config_entry_id: 01JC0EXAMPLE0000000000000
  days: 60
```

### Events

#### `vehicle_consumption_trip_ended`

Fired once per trip, when it is final: the **trip gap** after the odometer last moved, or 65 minutes if the trip gap is shorter. A trip shows up in the trips list after the trip gap, but an odometer polled hourly (Renault, MyPeugeot…) can still report the rest of the same drive within the hour and reopen it; the event waits until that can no longer happen, so it carries the figures of the whole drive, and a trip announced is never reopened (a later reading starts a new trip). A new trip starting makes the previous one final at once. Only for trips closed while Home Assistant runs (not for a trip closed at startup, which ended while it was stopped, nor for trips found in the history), and only when the odometer moved. The figures are in the units of the **Units** option.

| Field | Content |
|---|---|
| `entry_id`, `device_id`, `vehicle` | Config entry, vehicle device and vehicle name |
| `start`, `end` | First and last odometer move (ISO 8601) |
| `duration` | Minutes from `start` to `end` |
| `distance` | km (miles in imperial units) |
| `fuel`, `energy` | L (US gallons in imperial units) and kWh used |
| `fuel_consumption`, `energy_consumption` | L/100 km and kWh/100 km, or mpg and mi/kWh (`null` under 5 km) |
| `cost`, `cost_per_km` | In the Home Assistant currency, per km or per mile (`null` without a price) |
| `co2`, `co2_per_km` | kg and g/km (g/mi in imperial units) |
| `units` | `metric` or `imperial` |
| `estimated` | `true` when the trip's fuel / energy is estimated from its distance (coarse sensor, see *How it works*) |

```yaml
triggers:
  - trigger: event
    event_type: vehicle_consumption_trip_ended
    event_data:
      vehicle: My car
conditions:
  - condition: template
    value_template: "{{ trigger.event.data.distance >= 5 }}"
actions:
  - action: notify.mobile_app_phone
    data:
      title: Trip ended
      message: >-
        {{ trigger.event.data.distance }} km in {{ trigger.event.data.duration }} min,
        {{ trigger.event.data.fuel_consumption }} L/100 km, {{ trigger.event.data.cost }} €
```

### Diagnostics

**Settings → Devices & services → Vehicle Consumption → ⋮ → Download diagnostics** gives the entry, the tracked figures and the current state of each source sensor. VINs, plates, GPS positions, addresses and account data (user names, e-mails, tokens) are replaced by `**REDACTED**`.

### Card

The card is added to the dashboard resources by the integration. Add it from the dashboard (**Add card → Vehicle Consumption Card**) or in YAML:

```yaml
type: custom:vehicle-consumption-card
entity: sensor.my_car_consumption
```

| Option | Card | Default | Description |
|---|---|---|---|
| `entity` | both | Auto | The vehicle: its **Consumption** sensor. Leave empty for the first vehicle |
| `title` | both | Vehicle name | Card title |
| `show_title` | both | `true` | Show the title in the header (e.g. `false` under a section heading of your own) |
| `illustration` | both | `true` | Illustrated header: a fuel pump (fuel, plug-in hybrid) or a charging station (electric) on a road, with the tracking beside it. `false` for the classic header |
| `animations` | both | `true` | The animations and the transitions: `false` stops everything that moves in this card, as the reduced motion setting of the system does for all of them |
| `illustration_theme` | both | `auto` | Day or night picture: `auto` (follows the Home Assistant theme: night with a dark theme, day with a light theme), `day` or `night` |
| `model` | both | — | The vehicle of the header: a [car of the catalogue](#a-car-of-the-catalogue) |
| `paint` | both | the drawing's own | The paint of that car: a hex colour (`"#335688"`) |
| `chart` | both | `true` | Monthly bar chart |
| `chart_metric` | both | `consumption` | What the chart shows: `consumption`, `distance`, `cost` or `co2` (kg) |
| `months` | both | `6` | Number of months in the chart (3–12) |
| `trips` | both | `true` | **Recent trips** section |
| `refuels` | both | `true` | **Refuels** / **Charges** section |
| `lease` | both | `true` | **Lease allowance** section, when the vehicle has a lease: a gauge of the distance driven against the allowance with a mark at the pro rata (tap it for the curve of the allowance, the distance driven and the projection), the distance left, the distance a month to stay within and the cost of the overage |
| `add_button` | both | `true` | **+** button in the header to log a refuel or a charge |
| `language` | both | Auto | Force language: `en`, `fr`, `de`, `es`, `it`, `nl`, `pt`, `pl`, `ro`, `da`, `sv`, `bg`, `ru`, `uk`, `hu`, `sk`, `cs`, `sl`, `lv`, `el`, `sr` (Serbian, Cyrillic) or `sr-Latn` (Serbian, Latin) |
| `zoom` | mini | `true` | Detail button that opens the full card |

In the visual editor, **Vehicle** lists every vehicle set up in Vehicle Consumption, by name: nothing to look up, and a vehicle added later shows up in the list. The card picker previews the card with your first vehicle.

The header is an illustration 90 px high, over a road strip: the title with the average consumption as a pill right after it on the sky at its left, the buttons at its top right corner; at its right, left of the buttons, before the mountains, the vehicle (blue on fuel, green electric and plugged in, red for a plug-in hybrid) at the fuel pump (fuel and plug-in hybrid, with its fuel grade) or the charging station (electric), whose screen shows the fuel in the tank or the battery level, beside the tracking: the last 7 months' consumption (the current month coloured, the average dashed) and the last refuel or charge worked out (amount · cost). The car drives by while the vehicle is driving, the pump's screen blinks when the fuel or battery is low. The picture switches to night with a dark Home Assistant theme (day with a light one), and its motion stops with the system's reduced-motion setting. On a narrow card only the pump or the charging station stays beside the title.

The round icon in the header (a fuel pump, or a charging station for an electric vehicle) is coloured by the state of the vehicle: the primary colour when all is well, green while driving, orange when the fuel or battery is low, grey when the vehicle is not available. With `illustration: false`, the classic header keeps its gauge badge in the same colours.

The **+** button opens a popup at the top of the card to log a refuel (litres) or a charge (kWh), its total cost and, optionally, the odometer. The popup is modal: Tab stays inside it, Escape closes it and the focus goes back to the **+** button. The sections fold and unfold with a tap, and fold back on their own when you tap elsewhere.

#### A car of the catalogue

The vehicle of the header can be yours: one of the 456 cars of [juju35/vehicle-images](https://github.com/juju35/vehicle-images), in a factory paint or any other colour.

[Browse the catalogue](https://juju35.github.io/vehicle-images/) for its id and its paints, or [ask for a missing model](https://github.com/juju35/vehicle-images/issues/new?template=model_request.yml). The visual editor has it under the options, with a search, the brands and the paints.

```yaml
type: custom:vehicle-consumption-card
entity: sensor.my_car_consumption
model: renault-espace
paint: "#335688"            # optional: the drawing's own paint by default
```

The drawings are served by [jsDelivr](https://www.jsdelivr.com): the card loads the one it shows, the browser then keeps it. Without internet access the card draws its own car instead. A card without a chosen car never contacts jsDelivr.

#### Mini card

A compact view of the vehicle (**Add card → Vehicle Consumption Mini Card**): the header with the average consumption, the fuel and battery gauges, the last trip and the average. Its detail button at the top right opens the full card in place; a tap outside the card brings the compact view back. It takes the options of the full card (marked **both** above, used by the full view), plus `zoom` (**mini**):

```yaml
type: custom:vehicle-consumption-mini-card
entity: sensor.my_car_consumption
```

The card picker shows both cards with their name and description in Home Assistant's language.

## Screenshots

The card animates in these places, and stays still with `prefers-reduced-motion`:

- **Header**: the months' consumption bars grow beside the fuel pump or the charging station

  | Light | Dark |
  |---|---|
  | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/header.gif" alt="header animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/header-dark.gif" alt="header animation dark" width="400"> |

- **Header while driving**: a car drives by on the road

  | Light | Dark |
  |---|---|
  | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/header-driving.gif" alt="header driving animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/header-driving-dark.gif" alt="header driving animation dark" width="400"> |

- **Gauges**: the fuel and battery gauges fill up to their level when the card appears

  | Light | Dark |
  |---|---|
  | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/gauge.gif" alt="gauge animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/gauge-dark.gif" alt="gauge animation dark" width="400"> |

- **Chart**: the monthly bars grow from the bottom, the current month in the accent colour

  | Light | Dark |
  |---|---|
  | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/chart.gif" alt="chart animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/chart-dark.gif" alt="chart animation dark" width="400"> |

- **Driving**: while a trip is in progress, a dot pulses in the header

  | Light | Dark |
  |---|---|
  | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/driving.gif" alt="driving animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/driving-dark.gif" alt="driving animation dark" width="400"> |

| Fuel car | Electric car |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/card-fuel.png" alt="fuel" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/card-ev.png" alt="electric" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/card-fuel-dark.png" alt="fuel dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/card-ev-dark.png" alt="electric dark" width="400"> |

**A car of the catalogue** (`model`):

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/card-catalogue.png" alt="A car of the catalogue in the header" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/card-catalogue-dark.png" alt="A car of the catalogue in the header, dark" width="400"> |

| Plug-in hybrid | Add a refuel |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/card-hybrid.png" alt="plug-in hybrid" width="374"> | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/popup.png" alt="add a refuel" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/card-hybrid-dark.png" alt="plug-in hybrid dark" width="374"> | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/popup-dark.png" alt="add a refuel dark" width="400"> |

Mini card:

| Fuel car | Plug-in hybrid, dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/mini-card.png" alt="mini card" width="292"> | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/mini-card-dark.png" alt="mini card dark" width="292"> |

Mini card expanded with its top right button:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/mini-card-zoom.png" alt="mini card expanded to the full card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/mini-card-zoom-dark.png" alt="mini card expanded to the full card, dark" width="400"> |

Recent trips and refuels unfolded:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/card-sections.png" alt="sections" width="316"> | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/card-sections-dark.png" alt="sections dark" width="316"> |

Lease allowance unfolded, as a gauge and as a curve (a tap on the gauge switches):

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/card-lease.png" alt="lease gauge" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/card-lease-dark.png" alt="lease gauge dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/card-lease-curve.png" alt="lease curve" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-vehicle-consumption/main/screenshots/card-lease-curve-dark.png" alt="lease curve dark" width="400"> |

## How it works

Vehicle Consumption follows the levels reported by the car rather than asking you to log every refuel.

When a vehicle is added, the last 365 days of its sensors are replayed once, in order, as if the integration had been there: the past trips, refuels and charges are found the same way, at the prices of then when a price sensor is used (its value when the period starts, else the first one recorded). The recorded states give every reading (as long as the recorder keeps them, `purge_keep_days`: 10 days by default); before them, the hourly statistics give one reading an hour, so a trip there only ends after an hour parked.

- **Reference level**: for fuel (L) and energy (kWh), it keeps a reference level. When a reading goes **down**, the difference is counted as used and the reference follows. When it goes **up by at least the threshold** (3 L / 1 kWh by default), it is a **refuel or a charge**: the amount added is recorded, with its cost at the current price. A **smaller rise** is sensor noise (a tank sloshing, a battery warming up) and is ignored. `unknown` and `unavailable` readings are skipped. A level in % is turned into litres or kWh with the capacity you set; when a quantity (L) or energy (kWh) sensor is set too, the level is only shown, the quantity does the counting. A sensor can be used for one source only.
- **Home charger**: with a charger energy counter, a **home charge** is the counter going up, until it has not moved for 30 minutes. Its amount is what the counter delivered (losses included; a session counter going back to 0 starts a new session) and its cost that amount × the electricity price; it is listed as *Home charger*. A battery rise while the counter moves is that session, never counted twice; a battery rise while the charger is idle is a charge away from home, recorded as before. The energy used still comes from the battery going down.
- **Distance**: every rise of the odometer is added up (a jump over 2000 km is ignored as a glitch).
- **Trips**: a trip starts when the odometer moves and ends after the **trip gap** (30 minutes by default) without moving. Its distance, fuel, energy and cost are what was counted between its start and its end.
- **Estimated trips**: a coarse sensor (Renault reports whole litres) cannot measure a short trip: 11 km shows no drop (0 L, 0 €) and the next 2 km trip gets the whole litre. The step of the sensor is learnt from its readings (1 L for whole litres, 1 % of the capacity for a level); when a trip's expected use is under **5 steps**, its fuel or energy is the distance × the average consumption of the months up to the trip covering at least 300 km (else of the whole period), its cost follows at the current price, and it is marked `estimated: true` (*≈ Estimated* in the card's trip list, also in the trip sensors and the `vehicle_consumption_trip_ended` event). Only what is shown is estimated: the stored trips, the months and the total stay measured, so their sums stay true; the estimate applies to stored trips too, once the sensor's step has been seen after an update. A fine-grained sensor (hundredths of a litre) keeps its trips measured.
- **Prices**: the fuel price per litre and the electricity price per kWh come from a **sensor** (such as the station prices of [ha-carburants-france](https://github.com/juju35/ha-carburants-france), [Tankerkönig](https://www.home-assistant.io/integrations/tankerkoenig/) or [Fuel Compare](https://github.com/italo-lombardi/Home-Assistant-FuelCompare), or your electricity tariff) or a **fixed** value; a sensor wins over the fixed price. While the sensor is `unknown` or `unavailable` (a best-price sensor with no station for a while, a restart), its last price is used, and kept across restarts. Without any price, cost stays empty.
- **Fuel type and price**: with [ha-carburants-france](https://github.com/juju35/ha-carburants-france), [Tankerkönig](https://www.home-assistant.io/integrations/tankerkoenig/) or [Fuel Compare](https://github.com/italo-lombardi/Home-Assistant-FuelCompare), the price follows the vehicle's fuel type. A price sensor of another fuel is replaced by the one of the vehicle's fuel, at the same station or for the same best price; without a price sensor or a fixed price, the best price of the fuel is used (ha-carburants-france only: the others have no best price, so choose a sensor of your station). `petrol` says no grade, so it keeps the sensor chosen: pick `e10`, `sp95` or `sp98`. The fuel has to be followed there (Tankerkönig has E10, E5 for `sp95`, and diesel; Fuel Compare what the station sells: a premium diesel you chose is kept), otherwise the sensor chosen is kept; after adding one, reload the vehicle. A refuel has the price of its date: the first time you choose the exact fuel, the refuels already listed take the price of that fuel on their date and the costs of the trips, months and total follow (not for a plug-in hybrid, whose costs mix fuel and electricity). Refuels logged by hand stay as they are, and so do those older than the first price recorded. To price these too, with ha-carburants-france 1.25+, run its `carburants_france.import_prices` action (best prices only), then reload the vehicle. Changing the fuel again later only applies from then on.
- **CO₂** is the fuel used × the factor of its type (tailpipe CO₂ per litre: petrol 2.31 kg, diesel 2.68 kg, LPG 1.66 kg, E85 1.61 kg) plus the energy used × the grid factor (g/kWh, set in the options). It is worked out from the counted totals, so changing a factor applies to the whole history. Per km it is shown from 5 km, like the consumption.
- **Consumption** is the amount used divided by the distance, × 100. Under **5 km** it is not shown: too short to mean anything.
- **History**: months are kept for 24 months (local time), trips, refuels and charges for 365 days (the card lists the newest, with the count of the year). The days of the last 365 that are not counted yet are added from the recorder's history at every start and reload. Everything is stored in `.storage/vehicle_consumption.<entry_id>` and survives restarts.

## Development

The big frontend files are written as ES modules in `src/vehicle-consumption-card/` (entry `index.js`, translations one file per language in `i18n/`). `scripts/build-frontend.mjs` assembles them into `vehicle-consumption-card.js` in `custom_components/vehicle_consumption/frontend/`, which are not committed: build them before running Home Assistant, the tests or the screenshots. The modules share one scope once assembled, so top-level names stay unique; a new module must be listed in its `index.js`.

```bash
npm install --no-save --no-package-lock acorn@8.19.0 && node scripts/build-frontend.mjs
pip install -r requirements_test.txt && pytest
node --test test/*.test.mjs   # card tests
python scripts/screenshots.py  # renders the card with mock vehicles into screenshots/ (also makes the GIFs, needs ffmpeg)
```

### Releasing

1. Bump the version in `custom_components/vehicle_consumption/manifest.json`, `const.py` (`VERSION`) and the card (`VEHICLE_CONSUMPTION_CARD_VERSION` in `src/vehicle-consumption-card/core.js`)
2. Add a `## <version>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-vehicle-consumption/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`): it creates the tag and the GitHub release with the changelog section as notes, and attaches `vehicle_consumption.zip`

## Translations

The integration and the card follow the language of Home Assistant (Serbian in Latin script when Home Assistant is set to `sr-Latn`; `pt-BR` uses the European Portuguese texts). Currently supported:

| Language | Code |
|---|---|
| English | `en` |
| Français | `fr` |
| Deutsch | `de` |
| Español | `es` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português (Portugal) | `pt` |
| Polski | `pl` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |
| Српски (Serbian, Cyrillic) | `sr` |
| Srpski (Serbian, Latin) | `sr-Latn` |

Contributions for additional languages are welcome!

## License

[MIT](https://github.com/juju35/ha-vehicle-consumption/blob/main/LICENSE)

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
