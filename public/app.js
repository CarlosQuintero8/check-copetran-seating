const state = {
  stations: [],
  trips: [],
  selectedTrip: null,
  currentBus: null,
  mySeat: null,
  refreshTimer: null,
  isLoadingBus: false
};

const elements = {
  homeButton: document.querySelector("#home-button"),
  searchSection: document.querySelector("#search-section"),
  form: document.querySelector("#search-form"),
  origin: document.querySelector("#origin"),
  destination: document.querySelector("#destination"),
  date: document.querySelector("#departure-date"),
  searchButton: document.querySelector("#search-button"),
  searchStatus: document.querySelector("#search-status"),
  tripsSection: document.querySelector("#trips-section"),
  tripsList: document.querySelector("#trips-list"),
  tripsCount: document.querySelector("#trips-count"),
  tripSection: document.querySelector("#trip-section"),
  tripSummary: document.querySelector("#trip-summary"),
  refreshButton: document.querySelector("#refresh-button"),
  refreshInterval: document.querySelector("#refresh-interval"),
  availableCount: document.querySelector("#available-count"),
  busyCount: document.querySelector("#busy-count"),
  totalCount: document.querySelector("#total-count"),
  busMap: document.querySelector("#bus-map"),
  lastUpdated: document.querySelector("#last-updated"),
  errorBanner: document.querySelector("#error-banner")
};

const stationPickers = {
  origin: {
    input: elements.origin,
    options: document.querySelector("#origin-options"),
    selectedId: null,
    matches: [],
    activeIndex: -1
  },
  destination: {
    input: elements.destination,
    options: document.querySelector("#destination-options"),
    selectedId: null,
    matches: [],
    activeIndex: -1
  }
};

const currency = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0
});

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function stationLabel(station) {
  return station.code ? `${station.name} · ${station.code}` : station.name;
}

function setSearchStatus(message, isError = false) {
  elements.searchStatus.textContent = message;
  elements.searchStatus.classList.toggle("error", isError);
}

function showError(message) {
  elements.errorBanner.textContent = message;
  elements.errorBanner.classList.remove("hidden");
}

function clearError() {
  elements.errorBanner.textContent = "";
  elements.errorBanner.classList.add("hidden");
}

async function api(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "No se pudo completar la solicitud.");
  }

  return data;
}

function normalizeSearchText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function closeStationOptions(picker) {
  picker.options.hidden = true;
  picker.input.setAttribute("aria-expanded", "false");
  picker.input.removeAttribute("aria-activedescendant");
  picker.activeIndex = -1;
}

function renderStationOptions(picker) {
  const query = normalizeSearchText(picker.input.value);
  picker.matches = state.stations
    .filter((station) => normalizeSearchText(`${station.name} ${station.code}`).includes(query))
    .slice(0, 12);
  picker.activeIndex = -1;
  picker.options.replaceChildren();
  picker.input.removeAttribute("aria-activedescendant");

  if (picker.matches.length === 0) {
    const empty = document.createElement("div");
    empty.className = "station-empty";
    empty.textContent = "No se encontraron ciudades.";
    picker.options.append(empty);
  } else {
    picker.matches.forEach((station, index) => {
      const option = document.createElement("button");
      option.type = "button";
      option.tabIndex = -1;
      option.className = "station-option";
      option.id = `${picker.input.id}-option-${index}`;
      option.dataset.index = String(index);
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");
      option.textContent = stationLabel(station);
      option.addEventListener("pointerdown", (event) => event.preventDefault());
      option.addEventListener("click", () => selectStation(picker, station));
      picker.options.append(option);
    });
  }

  picker.options.hidden = false;
  picker.input.setAttribute("aria-expanded", "true");
}

function setActiveStationOption(picker) {
  const options = picker.options.querySelectorAll(".station-option");

  options.forEach((option, index) => {
    const isActive = index === picker.activeIndex;
    option.classList.toggle("active", isActive);
    option.setAttribute("aria-selected", String(isActive));
  });

  const activeOption = options[picker.activeIndex];
  if (activeOption) {
    picker.input.setAttribute("aria-activedescendant", activeOption.id);
    activeOption.scrollIntoView({ block: "nearest" });
  } else {
    picker.input.removeAttribute("aria-activedescendant");
  }
}

function moveActiveStationOption(picker, direction) {
  if (picker.matches.length === 0) return;

  if (picker.activeIndex < 0) {
    picker.activeIndex = direction > 0 ? 0 : picker.matches.length - 1;
  } else {
    picker.activeIndex = (picker.activeIndex + direction + picker.matches.length) % picker.matches.length;
  }

  setActiveStationOption(picker);
}

function selectStation(picker, station) {
  picker.selectedId = station.id;
  picker.input.value = stationLabel(station);
  picker.input.removeAttribute("aria-invalid");
  closeStationOptions(picker);
}

function setupStationPicker(picker) {
  picker.input.addEventListener("focus", () => renderStationOptions(picker));
  picker.input.addEventListener("click", () => {
    if (picker.options.hidden) renderStationOptions(picker);
  });
  picker.input.addEventListener("input", () => {
    picker.selectedId = null;
    picker.input.removeAttribute("aria-invalid");
    renderStationOptions(picker);
  });
  picker.input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (picker.options.hidden) renderStationOptions(picker);
      moveActiveStationOption(picker, event.key === "ArrowDown" ? 1 : -1);
      return;
    }

    if (event.key === "Enter" && !picker.options.hidden && picker.matches.length > 0) {
      event.preventDefault();
      const index = picker.activeIndex >= 0 ? picker.activeIndex : 0;
      selectStation(picker, picker.matches[index]);
      return;
    }

    if (event.key === "Escape" && !picker.options.hidden) {
      event.preventDefault();
      closeStationOptions(picker);
    }
  });
  picker.input.addEventListener("blur", () => closeStationOptions(picker));
}

function populateStations() {
  const bogota = state.stations.find((station) => station.id === "15");
  if (bogota) selectStation(stationPickers.origin, bogota);

  elements.origin.disabled = false;
  elements.destination.disabled = false;
  elements.searchButton.disabled = false;
}

async function loadStations() {
  setSearchStatus("Cargando ciudades...");

  try {
    const data = await api("/api/stations");
    state.stations = data.stations || [];
    populateStations();
    setSearchStatus("");
  } catch (error) {
    setSearchStatus(error.message, true);
  }
}

function createTag(text) {
  const tag = document.createElement("span");
  tag.className = "tag";
  tag.textContent = text;
  return tag;
}

function renderTrips() {
  elements.tripsList.replaceChildren();
  elements.tripsSection.classList.remove("hidden");
  elements.tripsCount.textContent = `${state.trips.length} viaje${state.trips.length === 1 ? "" : "s"}`;

  if (state.trips.length === 0) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "No se encontraron viajes para esta ruta y fecha.";
    elements.tripsList.append(empty);
    return;
  }

  for (const trip of state.trips) {
    const card = document.createElement("article");
    card.className = "trip-card";

    const time = document.createElement("div");
    time.className = "trip-time";
    const departure = document.createElement("strong");
    departure.textContent = trip.departure;
    const arrival = document.createElement("span");
    arrival.textContent = `Llega ${trip.arrival}`;
    time.append(departure, arrival);

    const details = document.createElement("div");
    const route = document.createElement("p");
    route.className = "trip-route";
    route.textContent = `${trip.origin.terminal || trip.origin.name} → ${trip.destination.terminal || trip.destination.name}`;
    const service = document.createElement("p");
    service.className = "trip-service";
    service.textContent = [trip.company, trip.service].filter(Boolean).join(" · ");
    const tags = document.createElement("div");
    tags.className = "trip-tags";
    trip.tags.slice(0, 3).forEach((tag) => tags.append(createTag(tag)));
    details.append(route, service, tags);

    const action = document.createElement("div");
    action.className = "trip-action";
    const availability = document.createElement("span");
    availability.className = "seat-availability";
    availability.textContent = `${trip.availableSeats} sillas disponibles`;
    const price = document.createElement("span");
    price.className = "trip-price";
    price.textContent = currency.format(trip.price);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button primary";
    button.textContent = "Ver sillas";
    button.addEventListener("click", () => selectTrip(trip));
    action.append(availability, price, button);

    card.append(time, details, action);
    elements.tripsList.append(card);
  }
}

async function searchTrips(event) {
  event.preventDefault();
  clearError();

  const originId = stationPickers.origin.selectedId;
  const destinationId = stationPickers.destination.selectedId;

  if (!originId || !destinationId) {
    const invalidPicker = !originId ? stationPickers.origin : stationPickers.destination;
    invalidPicker.input.setAttribute("aria-invalid", "true");
    invalidPicker.input.focus();
    renderStationOptions(invalidPicker);
    setSearchStatus("Selecciona un origen y un destino válidos de las sugerencias.", true);
    return;
  }

  if (originId === destinationId) {
    setSearchStatus("El origen y el destino deben ser diferentes.", true);
    return;
  }

  elements.searchButton.disabled = true;
  setSearchStatus("Buscando viajes...");
  stopAutoRefresh();

  try {
    const params = new URLSearchParams({
      origin: originId,
      destination: destinationId,
      date: elements.date.value
    });
    const data = await api(`/api/search?${params}`);
    state.trips = data.trips || [];
    renderTrips();
    setSearchStatus("");
  } catch (error) {
    setSearchStatus(error.message, true);
  } finally {
    elements.searchButton.disabled = false;
  }
}

function seatStorageKey(trip) {
  return `copetran-seat:${trip.id}`;
}

async function selectTrip(trip) {
  stopAutoRefresh();
  clearError();
  state.selectedTrip = trip;
  state.currentBus = null;
  state.mySeat = localStorage.getItem(seatStorageKey(trip));
  elements.tripSection.classList.remove("hidden");
  elements.tripSummary.textContent = `${trip.origin.terminal || trip.origin.name} → ${trip.destination.terminal || trip.destination.name} · ${trip.departure} · ${trip.service}`;
  elements.busMap.replaceChildren();
  elements.lastUpdated.textContent = "Cargando mapa de sillas...";
  elements.tripSection.scrollIntoView({ behavior: "smooth", block: "start" });
  await loadBusMap();
  scheduleAutoRefresh();
}

function renderSeat(cell) {
  if (cell.type !== "chair") {
    const space = document.createElement("div");
    space.className = `seat-space ${cell.type}`;
    space.style.gridRow = String(cell.row);
    space.style.gridColumn = String(cell.column);
    if (cell.type === "wc") space.textContent = "WC";
    if (cell.type === "tv") space.textContent = "TV";
    return space;
  }

  const seat = document.createElement("button");
  seat.type = "button";
  const isMine = state.mySeat === cell.seatCode;
  seat.className = `seat ${cell.state}${isMine ? " mine" : ""}`;
  seat.textContent = cell.label || cell.seatCode;
  seat.style.gridRow = String(cell.row);
  seat.style.gridColumn = String(cell.column);
  seat.title = `Silla ${cell.seatCode}: ${cell.state === "available" ? "disponible" : "no disponible"}`;
  seat.setAttribute("aria-label", `Silla ${cell.seatCode}, ${cell.state === "available" ? "disponible" : "no disponible"}${isMine ? ", tu silla" : ""}`);
  seat.addEventListener("click", () => {
    state.mySeat = state.mySeat === cell.seatCode ? null : cell.seatCode;
    if (state.mySeat) {
      localStorage.setItem(seatStorageKey(state.selectedTrip), state.mySeat);
    } else {
      localStorage.removeItem(seatStorageKey(state.selectedTrip));
    }
    renderBus(state.currentBus);
  });
  return seat;
}

function renderBus(bus) {
  if (!bus) return;
  state.currentBus = bus;
  elements.availableCount.textContent = String(bus.available);
  elements.busyCount.textContent = String(bus.busy);
  elements.totalCount.textContent = String(bus.totalSeats);
  elements.busMap.replaceChildren();

  for (const sector of bus.sectors) {
    const floor = document.createElement("section");
    floor.className = "bus-floor";
    const title = document.createElement("h3");
    title.textContent = bus.sectors.length > 1 ? `Piso ${sector.floor}` : "Distribución del bus";
    const grid = document.createElement("div");
    grid.className = "bus-grid";
    grid.style.gridTemplateColumns = `repeat(${sector.columns}, 40px)`;
    grid.style.gridTemplateRows = `repeat(${sector.rows}, 38px)`;

    for (const cell of sector.cells) {
      grid.append(renderSeat(cell));
    }

    floor.append(title, grid);
    elements.busMap.append(floor);
  }
}

async function loadBusMap({ silent = false } = {}) {
  if (!state.selectedTrip || state.isLoadingBus) return;
  state.isLoadingBus = true;
  elements.refreshButton.disabled = true;
  if (!silent) clearError();

  try {
    const data = await api("/api/busmap", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ internalIds: state.selectedTrip.internalIds })
    });
    const bus = data.buses?.[0];
    if (!bus) throw new Error("No se encontró el mapa de sillas de este viaje.");
    renderBus(bus);
    elements.lastUpdated.textContent = `Última actualización: ${new Date().toLocaleTimeString("es-CO")}`;
  } catch (error) {
    showError(error.message);
    elements.lastUpdated.textContent = "No se pudo actualizar el mapa.";
  } finally {
    state.isLoadingBus = false;
    elements.refreshButton.disabled = false;
  }
}

function stopAutoRefresh() {
  if (state.refreshTimer) {
    clearTimeout(state.refreshTimer);
    state.refreshTimer = null;
  }
}

function scheduleAutoRefresh() {
  stopAutoRefresh();
  if (!state.selectedTrip) return;
  const delay = Number(elements.refreshInterval.value) * 1000;

  state.refreshTimer = setTimeout(async () => {
    if (!document.hidden) {
      await loadBusMap({ silent: true });
    }
    scheduleAutoRefresh();
  }, delay);
}

elements.homeButton.addEventListener("click", () => {
  elements.searchSection.scrollIntoView({ behavior: "smooth", block: "start" });
  elements.origin.focus({ preventScroll: true });
  elements.origin.select();
});
elements.form.addEventListener("submit", searchTrips);
elements.refreshButton.addEventListener("click", () => loadBusMap());
elements.refreshInterval.addEventListener("change", scheduleAutoRefresh);

Object.values(stationPickers).forEach(setupStationPicker);
document.addEventListener("click", (event) => {
  for (const picker of Object.values(stationPickers)) {
    if (!picker.input.parentElement.contains(event.target)) closeStationOptions(picker);
  }
});

elements.date.value = localDateString();
loadStations();