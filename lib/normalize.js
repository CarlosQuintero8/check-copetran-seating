function normalizeStations(payload) {
  const stations = Array.isArray(payload?.content) ? payload.content : [];

  return stations
    .filter((item) => item?.city?.id)
    .map((item) => ({
      id: String(item.city.id),
      name: String(item.city.name || ""),
      code: String(item.city.code || "")
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

function normalizeSearch(payload) {
  const trips = payload?.content?.departure;
  if (!Array.isArray(trips)) return [];

  return trips
    .map((trip) => {
      const legs = Array.isArray(trip.travel_load) ? trip.travel_load : [];
      const firstLeg = legs[0] || {};
      const lastLeg = legs[legs.length - 1] || {};
      const internalIds = Array.isArray(trip.internal_id)
        ? trip.internal_id.map(String)
        : trip.internal_id
          ? [String(trip.internal_id)]
          : [];

      return {
        id: internalIds[0] || "",
        internalIds,
        company: trip.company?.name || "",
        service: trip.bus_data?.description || "",
        origin: {
          name: firstLeg.origin?.name || "",
          terminal: firstLeg.origin?.terminal || ""
        },
        destination: {
          name: lastLeg.destination?.name || "",
          terminal: lastLeg.destination?.terminal || ""
        },
        departure: firstLeg.departure?.time_format || firstLeg.departure?.time || "",
        arrival: lastLeg.arrival?.time_format || lastLeg.arrival?.time || "",
        departureDate: firstLeg.departure?.date || "",
        arrivalDate: lastLeg.arrival?.date || "",
        durationHours: Number(firstLeg.aprox_duration?.hours) || 0,
        availableSeats: Number(trip.available_sits) || 0,
        price: Number(trip.price) || 0,
        tags: (Array.isArray(trip.tags) ? trip.tags : [])
          .filter((tag) => tag.value)
          .map((tag) => tag.name)
      };
    })
    .filter((trip) => trip.id);
}

function normalizeBusMap(payload) {
  const buses = Array.isArray(payload?.content) ? payload.content : [];

  return buses.map((bus) => {
    const sectors = (Array.isArray(bus.sectors) ? bus.sectors : []).map((sector) => ({
      floor: Number(sector.floor) || 1,
      rows: Number(sector.rows) || 0,
      columns: Number(sector.columns) || 0,
      cells: (Array.isArray(sector.cells) ? sector.cells : []).map((cell) => ({
        row: Number(cell.row) || 0,
        column: Number(cell.column) || 0,
        type: cell.type || "space",
        seatCode: String(cell.seat_code || ""),
        label: String(cell.label || ""),
        state: String(cell.state || ""),
        price: Number(cell.price) || 0
      }))
    }));

    const chairs = sectors.flatMap((sector) => sector.cells).filter((cell) => cell.type === "chair");
    const available = chairs.filter((cell) => cell.state === "available").length;
    const busy = chairs.filter((cell) => cell.state === "busy").length;

    return {
      internalId: String(bus.internal_id || ""),
      availableSeats: Number(bus.available_sits) || available,
      totalSeats: chairs.length,
      available,
      busy,
      service: [bus.type_description, bus.name_description].filter(Boolean).join(" - "),
      operator: bus.operator?.name || "",
      sectors
    };
  });
}

module.exports = {
  normalizeStations,
  normalizeSearch,
  normalizeBusMap
};