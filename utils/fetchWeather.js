const axios = require("axios");

// Douéra / Algiers, Algeria
const LATITUDE = 36.75;
const LONGITUDE = 3.06;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Main source: Open-Meteo
async function fromOpenMeteo() {
  const { data } = await axios.get("https://api.open-meteo.com/v1/forecast", {
    params: {
      latitude: LATITUDE,
      longitude: LONGITUDE,
      current: "temperature_2m,relative_humidity_2m",
    },
    timeout: 8000,
  });
  const c = data && data.current;
  if (!c || typeof c.temperature_2m !== "number" || typeof c.relative_humidity_2m !== "number") {
    throw new Error("Unexpected response from Open-Meteo");
  }
  return { temperature: c.temperature_2m, humidity: c.relative_humidity_2m };
}

// Backup source: MET Norway (free, no key, needs a User-Agent)
async function fromMetNorway() {
  const { data } = await axios.get("https://api.met.no/weatherapi/locationforecast/2.0/compact", {
    params: { lat: LATITUDE, lon: LONGITUDE },
    headers: { "User-Agent": "WeatherStationStudentProject/1.0 github.com/amiraamiral/weather-station" },
    timeout: 8000,
  });
  const d = data && data.properties && data.properties.timeseries[0].data.instant.details;
  if (!d || typeof d.air_temperature !== "number" || typeof d.relative_humidity !== "number") {
    throw new Error("Unexpected response from MET Norway");
  }
  return { temperature: d.air_temperature, humidity: d.relative_humidity };
}

/**
 * Returns { temperature, humidity, timestamp }.
 * Tries Open-Meteo twice, then falls back to MET Norway.
 */
async function fetchWeather() {
  let values;
  try {
    try {
      values = await fromOpenMeteo();
    } catch (err) {
      await sleep(1500);
      values = await fromOpenMeteo();
    }
  } catch (err) {
    console.warn("Open-Meteo failed (" + err.message + "), using MET Norway");
    values = await fromMetNorway();
  }
  return { ...values, timestamp: new Date() };
}

module.exports = fetchWeather;