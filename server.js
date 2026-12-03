const path = require("path");
const express = require("express");
const { CopetranClient, CopetranError } = require("./lib/copetran");

const app = express();
const client = new CopetranClient();
const port = Number(process.env.PORT) || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function sendError(res, error) {
  const status = error instanceof CopetranError ? error.status : 500;
  const message = status === 500 ? "Error interno del servidor." : error.message;
  if (status === 500) console.error(error);
  res.status(status).json({ error: message });
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/stations", async (_req, res) => {
  try {
    res.json({ stations: await client.getStations() });
  } catch (error) {
    sendError(res, error);
  }
});

app.get("/api/search", async (req, res) => {
  const { origin, destination, date } = req.query;

  if (!origin || !destination || !date) {
    return res.status(400).json({ error: "Debes indicar origen, destino y fecha." });
  }

  if (!/^\d+$/.test(String(origin)) || !/^\d+$/.test(String(destination))) {
    return res.status(400).json({ error: "Origen o destino inválidos." });
  }

  if (String(origin) === String(destination)) {
    return res.status(400).json({ error: "El origen y el destino deben ser diferentes." });
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) {
    return res.status(400).json({ error: "La fecha debe tener formato YYYY-MM-DD." });
  }

  try {
    res.json({ trips: await client.search(String(origin), String(destination), String(date)) });
  } catch (error) {
    sendError(res, error);
  }
});

app.post("/api/busmap", async (req, res) => {
  const internalIds = req.body?.internalIds;

  if (!Array.isArray(internalIds) || internalIds.length === 0 || internalIds.length > 20) {
    return res.status(400).json({ error: "Debes indicar entre 1 y 20 viajes." });
  }

  if (internalIds.some((id) => typeof id !== "string" || !id.trim())) {
    return res.status(400).json({ error: "Identificador de viaje inválido." });
  }

  try {
    res.json({ buses: await client.getBusMap(internalIds.map((id) => id.trim())) });
  } catch (error) {
    sendError(res, error);
  }
});

app.use((_req, res) => {
  res.status(404).json({ error: "Ruta no encontrada." });
});

app.listen(port, () => {
  console.log(`Visor Copetran disponible en http://localhost:${port}`);
});