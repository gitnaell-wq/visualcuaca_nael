const searchForm = document.getElementById("searchForm");
const cityInput = document.getElementById("cityInput");
const loading = document.getElementById("loading");
const dashboard = document.getElementById("dashboard");
const message = document.getElementById("message");
const searchBtn = document.getElementById("searchBtn");

let temperatureChart = null;
let airChart = null;

searchForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const city = cityInput.value.trim();

    if (!city) {
        message.textContent = "Silakan masukkan nama kota!";
        return;
    }

    await getWeatherData(city);
});

async function getWeatherData(city) {
    loading.hidden = false;
    dashboard.hidden = true;
    message.textContent = "";
    searchBtn.disabled = true;

    try {
        // 1. GEOCODING API
        const geoURL =
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=id&format=json`;

        const geoResponse = await fetch(geoURL);

        if (!geoResponse.ok) {
            throw new Error("Gagal mengakses Geocoding API.");
        }

        const geoData = await geoResponse.json();

        if (!geoData.results || geoData.results.length === 0) {
            throw new Error("Kota tidak ditemukan. Coba nama kota lain.");
        }

        const location = geoData.results[0];

        const latitude = location.latitude;
        const longitude = location.longitude;

        // 2. WEATHER API
        const weatherURL =
            `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&hourly=temperature_2m&forecast_days=1&timezone=auto`;

        // 3. AIR QUALITY API
        const airURL =
            `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latitude}&longitude=${longitude}&current=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone&hourly=pm2_5,pm10,nitrogen_dioxide,ozone&timezone=auto`;

        // Mengambil kedua API secara bersamaan
        const [weatherResponse, airResponse] = await Promise.all([
            fetch(weatherURL),
            fetch(airURL)
        ]);

        if (!weatherResponse.ok || !airResponse.ok) {
            throw new Error("Gagal mengambil data cuaca atau kualitas udara.");
        }

        const weatherData = await weatherResponse.json();
        const airData = await airResponse.json();

        if (!weatherData.current || !airData.current) {
            throw new Error("Data API tidak tersedia untuk lokasi ini.");
        }

        // Menampilkan seluruh informasi
        displayWeather(location, weatherData);
        displayAirQuality(airData);

        // Membuat grafik berdasarkan data API
        createTemperatureChart(weatherData);
        createAirChart(airData);

        dashboard.hidden = false;

    } catch (error) {
        message.textContent = error.message;
        dashboard.hidden = true;

    } finally {
        loading.hidden = true;
        searchBtn.disabled = false;
    }
}

function displayWeather(location, data) {
    const current = data.current;

    document.getElementById("cityName").textContent =
        location.name;

    document.getElementById("countryName").textContent =
        `${location.admin1 || ""}, ${location.country || ""}`;

    document.getElementById("updatedTime").textContent =
        `Waktu pengamatan: ${current.time.replace("T", " ")}`;

    document.getElementById("temperature").textContent =
        `${current.temperature_2m}°C`;

    document.getElementById("humidity").textContent =
        `${current.relative_humidity_2m}%`;

    document.getElementById("windSpeed").textContent =
        `${current.wind_speed_10m} km/jam`;

    document.getElementById("weatherCode").textContent =
        current.weather_code;

    const weather = getWeatherDescription(
        current.weather_code,
        current.is_day
    );

    document.getElementById("weatherIcon").textContent =
        weather.icon;

    document.getElementById("weatherCondition").textContent =
        weather.description;
}

function getWeatherDescription(code, isDay) {
    const weatherConditions = {
        0: ["Cerah", isDay ? "☀️" : "🌙"],
        1: ["Cerah Berawan", "🌤️"],
        2: ["Berawan Sebagian", "⛅"],
        3: ["Mendung", "☁️"],
        45: ["Kabut", "🌫️"],
        48: ["Kabut Tebal", "🌫️"],
        51: ["Gerimis Ringan", "🌦️"],
        53: ["Gerimis Sedang", "🌦️"],
        55: ["Gerimis Lebat", "🌧️"],
        61: ["Hujan Ringan", "🌧️"],
        63: ["Hujan Sedang", "🌧️"],
        65: ["Hujan Lebat", "⛈️"],
        71: ["Salju Ringan", "🌨️"],
        73: ["Salju Sedang", "🌨️"],
        75: ["Salju Lebat", "❄️"],
        80: ["Hujan Lokal", "🌦️"],
        81: ["Hujan Lokal Sedang", "🌧️"],
        82: ["Hujan Lokal Lebat", "⛈️"],
        95: ["Badai Petir", "⛈️"],
        96: ["Badai Petir dan Hujan Es", "⛈️"],
        99: ["Badai Petir dan Hujan Es Lebat", "⛈️"]
    };

    const result = weatherConditions[code] ||
        ["Kondisi Tidak Diketahui", "🌡️"];

    return {
        description: result[0],
        icon: result[1]
    };
}

function displayAirQuality(data) {
    const current = data.current;

    const aqi = current.us_aqi;

    document.getElementById("aqi").textContent =
        aqi ?? "--";

    document.getElementById("pm25").textContent =
        formatValue(current.pm2_5);

    document.getElementById("pm10").textContent =
        formatValue(current.pm10);

    document.getElementById("no2").textContent =
        formatValue(current.nitrogen_dioxide);

    document.getElementById("o3").textContent =
        formatValue(current.ozone);

    const airQuality = getAirQualityLevel(aqi);

    const level = document.getElementById("airLevel");

    level.textContent = airQuality.level;
    level.style.backgroundColor = airQuality.background;
    level.style.color = airQuality.color;

    document.getElementById("aqi").style.color =
        airQuality.color;

    document.getElementById("airDescription").textContent =
        airQuality.description;
}

function formatValue(value) {
    return value == null ? "--" : Number(value).toFixed(1);
}

function getAirQualityLevel(aqi) {
    if (aqi == null || !Number.isFinite(Number(aqi))) {
        return {
            level: "Data tidak tersedia",
            description: "Indeks kualitas udara tidak tersedia.",
            background: "#e2e8f0",
            color: "#475569"
        };
    }

    if (aqi <= 50) {
        return {
            level: "Baik",
            description: "Kualitas udara baik dan risiko kesehatan rendah.",
            background: "#dcfce7",
            color: "#15803d"
        };
    }

    if (aqi <= 100) {
        return {
            level: "Sedang",
            description: "Kualitas udara dapat diterima, tetapi sebagian orang sensitif perlu berhati-hati.",
            background: "#fef9c3",
            color: "#a16207"
        };
    }

    if (aqi <= 150) {
        return {
            level: "Tidak Sehat bagi Kelompok Sensitif",
            description: "Kelompok sensitif sebaiknya mengurangi aktivitas berat di luar ruangan.",
            background: "#ffedd5",
            color: "#c2410c"
        };
    }

    if (aqi <= 200) {
        return {
            level: "Tidak Sehat",
            description: "Setiap orang dapat mulai mengalami dampak kesehatan.",
            background: "#fee2e2",
            color: "#dc2626"
        };
    }

    if (aqi <= 300) {
        return {
            level: "Sangat Tidak Sehat",
            description: "Risiko kesehatan meningkat. Hindari aktivitas luar ruangan.",
            background: "#f3e8ff",
            color: "#9333ea"
        };
    }

    return {
        level: "Berbahaya",
        description: "Kondisi darurat kesehatan. Hindari paparan udara luar.",
        background: "#fecaca",
        color: "#991b1b"
    };
}

function createTemperatureChart(data) {
    const hourly = data.hourly;

    const currentIndex = hourly.time.findIndex(
        time => time >= data.current.time
    );

    if (currentIndex === -1) {
        throw new Error("Data grafik suhu tidak tersedia.");
    }

    // Mengambil 6 data suhu per jam dari API
    const times = hourly.time.slice(
        currentIndex,
        currentIndex + 6
    );

    const temperatures = hourly.temperature_2m.slice(
        currentIndex,
        currentIndex + 6
    );

    if (temperatureChart) {
        temperatureChart.destroy();
    }

    const ctx = document.getElementById("temperatureChart");

    temperatureChart = new Chart(ctx, {
        type: "line",

        data: {
            labels: times.map(time => time.slice(11, 16)),

            datasets: [{
                label: "Suhu (°C)",
                data: temperatures,
                borderColor: "#2563eb",
                backgroundColor: "rgba(37, 99, 235, 0.15)",
                borderWidth: 3,
                fill: true,
                tension: 0.4,
                pointRadius: 5
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: true,

            plugins: {
                legend: {
                    display: true
                }
            },

            scales: {
                y: {
                    title: {
                        display: true,
                        text: "Suhu (°C)"
                    }
                },

                x: {
                    title: {
                        display: true,
                        text: "Waktu Pengamatan"
                    }
                }
            }
        }
    });
}

function createAirChart(data) {
    const current = data.current;

    const pollutantNames = [
        "PM2.5",
        "PM10",
        "NO2",
        "O3"
    ];

    const pollutantValues = [
        current.pm2_5,
        current.pm10,
        current.nitrogen_dioxide,
        current.ozone
    ];

    if (airChart) {
        airChart.destroy();
    }

    const ctx = document.getElementById("airChart");

    airChart = new Chart(ctx, {
        type: "bar",

        data: {
            labels: pollutantNames,

            datasets: [{
                label: "Konsentrasi (µg/m³)",
                data: pollutantValues,
                backgroundColor: [
                    "#2563eb",
                    "#06b6d4",
                    "#f59e0b",
                    "#8b5cf6"
                ],
                borderRadius: 8
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: true,

            plugins: {
                legend: {
                    display: true
                }
            },

            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: "Konsentrasi (µg/m³)"
                    }
                },

                x: {
                    title: {
                        display: true,
                        text: "Jenis Polutan"
                    }
                }
            }
        }
    });
}

getWeatherData("Medan");
