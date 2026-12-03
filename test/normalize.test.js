const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeStations, normalizeSearch, normalizeBusMap } = require("../lib/normalize");

test("normaliza ciudades", () => {
  const result = normalizeStations({
    content: [
      { city: { id: "34", name: "BUCARAMANGA", code: "SAN (Todas)" } },
      { city: { id: "15", name: "BOGOTA", code: "DC (Todas)" } }
    ]
  });

  assert.equal(result.length, 2);
  assert.equal(result[0].id, "15");
  assert.equal(result[1].name, "BUCARAMANGA");
});

test("normaliza un viaje y conserva identificadores internos", () => {
  const result = normalizeSearch({
    content: {
      departure: [
        {
          internal_id: ["abc123"],
          company: { name: "Copetran LTDA" },
          bus_data: { description: "Preferencial de Lujo" },
          travel_load: [
            {
              origin: { name: "BOGOTA", terminal: "Terminal del Norte" },
              destination: { name: "BUCARAMANGA", terminal: "Terminal de Bucaramanga" },
              departure: { time_format: "12:21 PM", date: "2026-12-03" },
              arrival: { time_format: "11:59 PM", date: "2026-12-03" },
              aprox_duration: { hours: 11 }
            }
          ],
          available_sits: 29,
          price: 90000,
          tags: [{ name: "Directo", value: true }, { name: "Oculto", value: false }]
        }
      ]
    }
  });

  assert.equal(result[0].id, "abc123");
  assert.deepEqual(result[0].internalIds, ["abc123"]);
  assert.equal(result[0].availableSeats, 29);
  assert.deepEqual(result[0].tags, ["Directo"]);
});

test("normaliza el mapa y cuenta sillas", () => {
  const result = normalizeBusMap({
    content: [
      {
        internal_id: "abc123",
        available_sits: 1,
        sectors: [
          {
            floor: 1,
            rows: 2,
            columns: 2,
            cells: [
              { row: 1, column: 1, type: "chair", seat_code: "01", label: "01", state: "available" },
              { row: 1, column: 2, type: "chair", seat_code: "02", label: "02", state: "busy" },
              { row: 2, column: 1, type: "wc", seat_code: "", label: "", state: "" }
            ]
          }
        ]
      }
    ]
  });

  assert.equal(result[0].totalSeats, 2);
  assert.equal(result[0].available, 1);
  assert.equal(result[0].busy, 1);
  assert.equal(result[0].sectors[0].cells.length, 3);
});