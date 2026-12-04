# Trip Detail Page — Missing Backend Data

**Page:** `/trips/[id]` (Trip details)
**Endpoints used:** `GET /trips/{id}`, `GET /trips/{id}/checkpoints`
**Checked against:** `GET /trips/2` response, 2026-12-03

The trip, vehicle and driver details on this page are covered by the current response. The items below are
not returned, so the frontend currently shows placeholder values for them.

## 1. Trip progress (Tracking details tab)

These belong on the trip's `attributes` in `GET /trips/{id}`.

| Field | Type | Currently returned | Used for |
|---|---|---|---|
| `distance_km` | number | `null` | Total planned trip distance |
| `distance_covered_km` | number | missing | "Distance Covered" card |
| `distance_remaining_km` | number | missing | "Distance Left" card |
| `avg_speed` | number (km/h) | missing | "Avg Speed" card |

Notes:
- Distance covered, distance remaining and average speed should update while the trip is in progress.
- For a trip that has not started, return `0` (or `null`), not an omitted field.

## 2. Vehicle capacity (right-hand column)

| Field | Type | Currently returned | Used for |
|---|---|---|---|
| `current_load` | number | missing | Load gauge: current load |
| `max_load` | number | missing (vehicle `gvm` is also `null`) | Load gauge: maximum capacity |
| `load_category` | string | missing | Cargo type label, e.g. "Electronics" |
| `load_unit` | string (`kg` / `lbs` / `t`) | missing | Unit shown on the gauge |

**To decide:** should `max_load` come from the trip or from the vehicle (`gvm`)? If capacity is not tracked yet,
confirm, and the card will be hidden.

## 3. Planned route stops

| Field | Type | Currently returned | Used for |
|---|---|---|---|
| `routes` | array | missing | Planned stops and checkpoints on the map and timeline |

Expected shape for each item:

```json
{
  "route_order": 1,
  "location_name": "string",
  "coordinates": { "latitude": 0, "longitude": 0 },
  "expected_arrival_time": "ISO 8601",
  "is_checkpoint": true,
  "is_stop_point": false
}
```

**To decide:** confirm whether `GET /trips/{id}/checkpoints` already covers this. If it does, `routes` is not needed.

## 4. Chat with driver (no endpoint)

The chat panel shows mock messages, and sending a message does nothing.

Needed:
- `GET /trips/{id}/messages`: list of messages (`id`, `sender`: `user` | `driver`, `text`, `timestamp`, `read`)
- `POST /trips/{id}/messages`: send a message (`text`)
- Real-time delivery for new messages (the existing broadcasting channel is fine)

**To decide:** should messages belong to the trip or to the driver?

## 5. Cargo photo reports (no endpoint)

The section shows three mock photos, and "Request photo" does nothing.

Needed:
- `GET /trips/{id}/photos`: list of photos (`id`, `url`, `checkpoint`, `location`, `timestamp`)
- `POST /trips/{id}/photos/request`: ask the driver to upload a photo

## Summary

| # | Item | Type of work |
|---|---|---|
| 1 | `distance_km`, `distance_covered_km`, `distance_remaining_km`, `avg_speed` | Add or populate fields |
| 2 | `current_load`, `max_load`, `load_category`, `load_unit` | Add fields, or confirm the card is dropped |
| 3 | `routes` | Add field, or confirm checkpoints covers it |
| 4 | Trip chat | New endpoints |
| 5 | Cargo photos | New endpoints |

Until these are available, the frontend will show "—" or an empty state in place of placeholder values.
