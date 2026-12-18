require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const Reading = require("./models/Reading");
const fetchWeather = require("./utils/fetchWeather");
const readingRoutes = require("./routes/readingRoutes");

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/WeatherDB";
const ONE_HOUR = 60 * 60 * 1000;

app.use(express.json());
app.use(express.static("public"));
app.use("/api", readingRoutes);

// Collect one reading and store it (used by the hourly task)
async function fetchAndStore() {
  try {
    const data = await fetchWeather();
    await Reading.create(data);
    console.log("Reading stored:", data.temperature, "°C /", data.humidity, "%");
  } catch (err) {
    console.error("Scheduled collection failed:", err.message);
  }
}

// Take a first reading at startup if the last one is older than an hour
// (free hosting plans sleep, so the timer alone can miss hours)
async function collectIfStale() {
  const latest = await Reading.findOne().sort({ timestamp: -1 });
  if (!latest || Date.now() - latest.timestamp.getTime() > ONE_HOUR) {
    await fetchAndStore();
  }
}

mongoose
  .connect(MONGODB_URI)
  .then(() => {
    console.log("Connected to MongoDB");
    collectIfStale().catch((e) => console.error(e.message));
    setInterval(fetchAndStore, ONE_HOUR);
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  });
