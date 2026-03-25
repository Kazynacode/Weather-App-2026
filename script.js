document.addEventListener('DOMContentLoaded', () => {
  const searchBtn = document.getElementById('search-btn');
  const cityInput = document.getElementById('city-input');
  
  const weatherContent = document.getElementById('weather-content');
  const loadingState = document.getElementById('loading-state');
  const errorState = document.getElementById('error-state');
  const errorMessage = document.getElementById('error-message');

  const cityNameEl = document.getElementById('city-name');
  const currentDateEl = document.getElementById('current-date');
  const currentTempEl = document.getElementById('current-temp');
  const currentIconEl = document.getElementById('current-icon');
  const currentConditionEl = document.getElementById('current-condition');
  
  const windSpeedEl = document.getElementById('wind-speed');
  const humidityEl = document.getElementById('humidity'); // Open-Meteo current_weather doesn't have humidity directly, we'll fetch hourly for it if possible or simulate if not in simple mode. Let's use hourly.
  
  const forecastContainer = document.getElementById('forecast-container');

  // Open-Meteo API doesn't require keys
  const GEO_API_URL = "https://geocoding-api.open-meteo.com/v1/search";
  const WEATHER_API_URL = "https://api.open-meteo.com/v1/forecast";

  // WMO Weather interpretation codes
  const weatherCodes = {
    0: { condition: 'Clear sky', icon: 'bi-sun-fill', theme: 'theme-sunny' },
    1: { condition: 'Mainly clear', icon: 'bi-brightness-high-fill', theme: 'theme-sunny' },
    2: { condition: 'Partly cloudy', icon: 'bi-cloud-sun-fill', theme: 'theme-cloudy' },
    3: { condition: 'Overcast', icon: 'bi-clouds-fill', theme: 'theme-cloudy' },
    45: { condition: 'Fog', icon: 'bi-cloud-haze2-fill', theme: 'theme-cloudy' },
    48: { condition: 'Depositing rime fog', icon: 'bi-cloud-haze-fill', theme: 'theme-cloudy' },
    51: { condition: 'Light drizzle', icon: 'bi-cloud-drizzle-fill', theme: 'theme-rainy' },
    53: { condition: 'Moderate drizzle', icon: 'bi-cloud-drizzle-fill', theme: 'theme-rainy' },
    55: { condition: 'Dense drizzle', icon: 'bi-cloud-drizzle-fill', theme: 'theme-rainy' },
    61: { condition: 'Slight rain', icon: 'bi-cloud-rain-fill', theme: 'theme-rainy' },
    63: { condition: 'Moderate rain', icon: 'bi-cloud-rain-fill', theme: 'theme-rainy' },
    65: { condition: 'Heavy rain', icon: 'bi-cloud-rain-heavy-fill', theme: 'theme-rainy' },
    71: { condition: 'Slight snow', icon: 'bi-cloud-snow-fill', theme: 'theme-snowy' },
    73: { condition: 'Moderate snow', icon: 'bi-cloud-snow-fill', theme: 'theme-snowy' },
    75: { condition: 'Heavy snow', icon: 'bi-cloud-snow-fill', theme: 'theme-snowy' },
    77: { condition: 'Snow grains', icon: 'bi-cloud-snow-fill', theme: 'theme-snowy' },
    80: { condition: 'Slight rain showers', icon: 'bi-cloud-rain-fill', theme: 'theme-rainy' },
    81: { condition: 'Moderate rain showers', icon: 'bi-cloud-rain-heavy-fill', theme: 'theme-rainy' },
    82: { condition: 'Violent rain showers', icon: 'bi-cloud-rain-heavy-fill', theme: 'theme-rainy' },
    85: { condition: 'Slight snow showers', icon: 'bi-cloud-snow-fill', theme: 'theme-snowy' },
    86: { condition: 'Heavy snow showers', icon: 'bi-cloud-snow-fill', theme: 'theme-snowy' },
    95: { condition: 'Thunderstorm', icon: 'bi-cloud-lightning-rain-fill', theme: 'theme-rainy' },
    96: { condition: 'Thunderstorm with hail', icon: 'bi-cloud-lightning-rain-fill', theme: 'theme-rainy' },
    99: { condition: 'Thunderstorm with heavy hail', icon: 'bi-cloud-lightning-rain-fill', theme: 'theme-rainy' },
  };

  const UnknownWeather = { condition: 'Unknown', icon: 'bi-cloud-fill', theme: 'theme-cloudy' };

  function formatDate(dateString) {
    const options = { weekday: 'long', day: 'numeric', month: 'long' };
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', options);
  }

  function getDayName(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  }

  function changeTheme(themeClass) {
    document.body.classList.remove('theme-sunny', 'theme-cloudy', 'theme-rainy', 'theme-snowy');
    document.body.classList.add(themeClass);
  }

  async function fetchWeatherByCity(cityName) {
    showLoading();

    try {
      // 1. Geocode the city name to get coordinates
      const geoRes = await fetch(`${GEO_API_URL}?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`);
      const geoData = await geoRes.json();

      if (!geoData.results || geoData.results.length === 0) {
        throw new Error("City not found");
      }

      const location = geoData.results[0];
      const { latitude, longitude, name, country } = location;

      // 2. Fetch weather data using coordinates
      const weatherRes = await fetch(`${WEATHER_API_URL}?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,wind_speed_10m,relative_humidity_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`);
      const weatherData = await weatherRes.json();

      updateUI(name, country, weatherData);

    } catch (err) {
      showError(err.message);
    }
  }

  function updateUI(city, country, data) {
    // Current Weather
    const current = data.current;
    const daily = data.daily;
    const codeInfo = weatherCodes[current.weather_code] || UnknownWeather;

    cityNameEl.textContent = `${city}, ${country || ''}`.replace(/,\s*$/, "");
    currentDateEl.textContent = formatDate(current.time);
    currentTempEl.textContent = Math.round(current.temperature_2m);
    
    currentIconEl.className = `weather-icon bi ${codeInfo.icon}`;
    currentConditionEl.textContent = codeInfo.condition;
    
    windSpeedEl.textContent = `${current.wind_speed_10m} km/h`;
    humidityEl.textContent = `${current.relative_humidity_2m} %`;

    // Forecast
    forecastContainer.innerHTML = '';
    
    // Skip today (index 0), show next 7 days
    for (let i = 1; i < daily.time.length; i++) {
        const dateStr = daily.time[i];
        const dayName = getDayName(dateStr);
        const maxTemp = Math.round(daily.temperature_2m_max[i]);
        const minTemp = Math.round(daily.temperature_2m_min[i]);
        const dcodeInfo = weatherCodes[daily.weather_code[i]] || UnknownWeather;

        const forecastItem = document.createElement('div');
        forecastItem.className = 'forecast-item';
        forecastItem.innerHTML = `
          <p class="forecast-day">${dayName}</p>
          <i class="forecast-icon bi ${dcodeInfo.icon}"></i>
          <p class="forecast-temp">${maxTemp}°</p>
          <p class="forecast-temp-min">${minTemp}°</p>
        `;
        forecastContainer.appendChild(forecastItem);
    }

    // Update Theme
    changeTheme(codeInfo.theme);

    // Hide loading/error and show content
    loadingState.classList.add('hidden');
    errorState.classList.add('hidden');
    weatherContent.classList.remove('hidden');
  }

  function showLoading() {
    weatherContent.classList.add('hidden');
    errorState.classList.add('hidden');
    loadingState.classList.remove('hidden');
    loadingState.innerHTML = '<p>Fetching the latest weather... ✨</p>';
  }

  function showError(msg) {
    weatherContent.classList.add('hidden');
    loadingState.classList.add('hidden');
    errorState.classList.remove('hidden');
    errorMessage.textContent = msg;
  }

  // Event Listeners
  searchBtn.addEventListener('click', () => {
    const val = cityInput.value.trim();
    if (val) {
      fetchWeatherByCity(val);
    }
  });

  cityInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      const val = cityInput.value.trim();
      if (val) {
        fetchWeatherByCity(val);
      }
    }
  });

  // Default fetch
  fetchWeatherByCity('London');
});
