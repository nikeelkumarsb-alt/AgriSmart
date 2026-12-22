"""Convert MET Norway's forecast to the API's common weather shape."""
from datetime import datetime
from collections import defaultdict
import requests
from cachecontrol import CacheControl

session = CacheControl(requests.Session())
USER_AGENT = "AgriSmart/1.0 (https://github.com/nikeelkumarsb-alt/AgriSmart)"

def weather_code(symbol):
    if not symbol:
        return None
    if "thunder" in symbol: return 95
    if "snow" in symbol or "sleet" in symbol: return 71
    if "rain" in symbol: return 63
    if "fog" in symbol: return 45
    if "partlycloudy" in symbol: return 2
    if "cloudy" in symbol: return 3
    if "fair" in symbol: return 1
    if "clearsky" in symbol: return 0
    return None

def period_data(rows, index):
    row = rows[index]
    data = row["data"]
    if index + 1 < len(rows):
        start = datetime.fromisoformat(row["time"].replace("Z", "+00:00"))
        end = datetime.fromisoformat(rows[index + 1]["time"].replace("Z", "+00:00"))
        hours = int((end - start).total_seconds() / 3600)
        return data.get(f"next_{hours}_hours", {})
    return {}

def normalize_met(payload):
    rows = payload["properties"]["timeseries"]
    if not rows:
        raise ValueError("Empty MET forecast")
    first = rows[0]
    instant = first["data"]["instant"]["details"]
    period = period_data(rows, 0)
    precipitation = period.get("details", {})
    symbol = period.get("summary", {}).get("symbol_code", "")
    wind = instant.get("wind_speed")
    current = {
        "time": first["time"], "temperature_2m": instant["air_temperature"],
        "relative_humidity_2m": instant.get("relative_humidity"),
        "apparent_temperature": instant.get("apparent_air_temperature"),
        "precipitation": precipitation.get("precipitation_amount"),
        "precipitation_probability": precipitation.get("probability_of_precipitation"),
        "cloud_cover": instant.get("cloud_area_fraction"),
        "wind_speed_10m": round(wind * 3.6, 1) if wind is not None else None,
        "pressure_msl": instant.get("air_pressure_at_sea_level"),
        "surface_pressure": None, "visibility": None,
        "uv_index": instant.get("ultraviolet_index_clear_sky"),
        "weather_code": weather_code(symbol),
        "is_day": 1 if symbol.endswith("_day") else 0 if symbol.endswith("_night") else None,
    }
    groups = defaultdict(list)
    for index, row in enumerate(rows):
        groups[row["time"][:10]].append((row["data"]["instant"]["details"], period_data(rows, index)))
    daily = {key: [] for key in (
        "time", "temperature_2m_max", "temperature_2m_min", "precipitation_sum",
        "precipitation_probability_max", "weather_code")}
    for day, entries in list(groups.items())[:7]:
        temps = [instant["air_temperature"] for instant, _ in entries]
        rain = [p.get("details", {}).get("precipitation_amount") for _, p in entries]
        chances = [p.get("details", {}).get("probability_of_precipitation") for _, p in entries]
        codes = [weather_code(p.get("summary", {}).get("symbol_code", "")) for _, p in entries]
        daily["time"].append(day)
        daily["temperature_2m_max"].append(max(temps))
        daily["temperature_2m_min"].append(min(temps))
        daily["precipitation_sum"].append(round(sum(rain), 1) if all(v is not None for v in rain) else None)
        daily["precipitation_probability_max"].append(max((v for v in chances if v is not None), default=None))
        daily["weather_code"].append(next((v for v in codes if v is not None and v >= 45), next((v for v in codes if v is not None), None)))
    return {"current": current, "daily": daily, "hourly": {}, "source": "MET Norway",
            "timezone": "UTC", "source_url": "https://www.met.no/en",
            "license_url": "https://creativecommons.org/licenses/by/4.0/",
            "forecast_adjustment": "Converted to UTC daily summaries; precipitation groups cover available forecast periods."}

def met_forecast(latitude, longitude):
    response = session.get("https://api.met.no/weatherapi/locationforecast/2.0/complete",
                           params={"lat": f"{latitude:.4f}", "lon": f"{longitude:.4f}"},
                           headers={"User-Agent": USER_AGENT}, timeout=12)
    response.raise_for_status()
    return normalize_met(response.json())
