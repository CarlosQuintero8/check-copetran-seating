# Check Copetran Seating

Visor personal no oficial para consultar la disponibilidad de las sillas de los viajes de Copetran y ver cómo cambia mientras se acerca la salida.

## Qué incluye el MVP

- Buscador por origen, destino y fecha.
- Listado de viajes con horario, terminales, servicio, precio y sillas disponibles.
- Mapa de sillas por piso.
- Estados: disponible, no disponible y “mi silla”.
- Actualización automática configurable entre 10 y 60 segundos.
- Registro local de la silla seleccionada para cada viaje.

## Requisitos

- Node.js 20 o superior.
- Conexión a Internet.

## Ejecutar

Desde esta carpeta:

```powershell
npm install
npm run dev
```

Luego abre:

http://localhost:3000

Para ejecutarlo sin recarga automática:

```powershell
npm start
```

## Probar

```powershell
npm test
```

## Cómo funciona

El backend local consulta la misma API REST interna que utiliza el sitio público de Copetran:

1. Lee la configuración pública de `tiquetes.copetran.com`.
2. Obtiene el acceso automático del canal whitelabel de Copetran.
3. Consulta estaciones con `GET /station/stations`.
4. Consulta viajes con `GET /search/{origen}/{destino}/{fecha}`.
5. Consulta el mapa con `POST /busmap/busmap`.

El token se mantiene únicamente en memoria dentro del proceso local. No se guarda en el código ni en el navegador.

## Importante

- Este proyecto es para uso personal y no está afiliado a Copetran ni a Pinbus.
- La API es interna y no oficial; puede cambiar sin previo aviso.
- “No disponible” puede significar vendida, reservada temporalmente o bloqueada.
- La distribución de sillas es una representación de disponibilidad, no una garantía de ubicación física.
- Usa intervalos de actualización razonables. El valor recomendado es 20 o 30 segundos.
- No publiques este proyecto como un servicio masivo sin autorización y sin revisar los términos de Copetran y Pinbus.

## Estructura

```text
check-copetran-seating/
├── lib/
│   ├── copetran.js       # Cliente de la API y manejo de token
│   └── normalize.js      # Normalización de respuestas
├── public/
│   ├── index.html        # Interfaz
│   ├── styles.css        # Estilos
│   └── app.js            # Buscador, mapa y actualización automática
├── test/
│   └── normalize.test.js
├── .gitignore
├── package.json
├── README.md
└── server.js
```