const axios = require("axios");

// Douéra / Algiers, Algeria
const LATITUDE = 36.75;
const LONGITUDE = 3.06;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function requestWeather() {
  const { data } = await axios.get("https://api.open-meteo.com/v1/forecast", {
    params: {
      latitude: LATITUDE,
      longitude: LONGITUDE,
      current: "temperature_2m,relative_humidity_2m",
    },
    timeout: 10000,
  });
  return data;
}

/**
 * Calls Open-Meteo and returns { temperature, humidity, timestamp }.
 * Retries a few times when the API is busy (429) or temporarily down (5xx).
 */
async function fetchWeather() {
  let data;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      data = await requestWeather();
      break;
    } catch (err) {
      const status = err.response && err.response.status;
      const retryable = status === 429 || (status >= 500 && status < 600) || !status;
      if (!retryable || attempt === 4) throw err;
      await sleep(attempt * 2000); // wait 2s, 4s, 6s
    }
  }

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
    timestamp: new Date(),
  };
}

module.exports = fetchWeather;