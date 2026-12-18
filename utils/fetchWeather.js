const axios = require("axios");

// Douéra / Algiers, Algeria
const LATITUDE = 36.75;
const LONGITUDE = 3.06;

/**
 * Calls Open-Meteo and returns { temperature, humidity, timestamp }.
 */
async function fetchWeather() {
  const url = "https://api.open-meteo.com/v1/forecast";
  const { data } = await axios.get(url, {
    params: {
      latitude: LATITUDE,
      longitude: LONGITUDE,
      current: "temperature_2m,relative_humidity_2m",
    },
    timeout: 10000,
  });

  const current = data && data.current;
  if (
    !current ||
    typeof current.temperature_2m !== "number" ||
    typeof current.relative_humidity_2m !== "number"
  ) {
    throw new Error("Unexpected response from the weather API");
  }

  return {
    temperature: current.temperature_2m,
    humidity: current.relative_humidity_2m,
    timestamp: new Date(), // moment the reading was collected
  };
}

module.exports = fetchWeather;
