const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
require("dotenv").config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const cameraListPath = path.join(__dirname, "..", "..", "frontend", "public", "cam-list.json");

async function ensureSchema(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS cameras (
      id SERIAL PRIMARY KEY,
      source_id TEXT UNIQUE,
      name TEXT NOT NULL,
      road TEXT,
      city TEXT,
      latitude DOUBLE PRECISION NOT NULL,
      longitude DOUBLE PRECISION NOT NULL,
      stream_url TEXT,
      status TEXT DEFAULT 'online',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await client.query("ALTER TABLE cameras ADD COLUMN IF NOT EXISTS source_id TEXT");
  await client.query("ALTER TABLE cameras ALTER COLUMN name TYPE TEXT");
  await client.query("ALTER TABLE cameras ALTER COLUMN road TYPE TEXT");
  await client.query("ALTER TABLE cameras ALTER COLUMN city TYPE TEXT");
  await client.query("ALTER TABLE cameras ALTER COLUMN status TYPE TEXT");
  await client.query("CREATE UNIQUE INDEX IF NOT EXISTS cameras_source_id_idx ON cameras (source_id)");
  await client.query("CREATE INDEX IF NOT EXISTS cameras_lat_lon_idx ON cameras (latitude, longitude)");
  await client.query("CREATE INDEX IF NOT EXISTS cameras_name_idx ON cameras (name)");
}

async function importCameras() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing in backend/.env");
  }

  const raw = fs.readFileSync(cameraListPath, "utf8");
  const cameras = JSON.parse(raw);
  const client = await pool.connect();

  try {
    await ensureSchema(client);
    await client.query("BEGIN");

    for (const camera of cameras) {
      await client.query(
        `
          INSERT INTO cameras
            (source_id, name, latitude, longitude, stream_url, status, updated_at)
          VALUES
            ($1, $2, $3, $4, $5, 'online', CURRENT_TIMESTAMP)
          ON CONFLICT (source_id) DO UPDATE SET
            name = EXCLUDED.name,
            latitude = EXCLUDED.latitude,
            longitude = EXCLUDED.longitude,
            stream_url = EXCLUDED.stream_url,
            status = EXCLUDED.status,
            updated_at = CURRENT_TIMESTAMP
        `,
        [
          camera.id,
          camera.name,
          Number(camera.lat),
          Number(camera.lon),
          camera.cam_url,
        ]
      );
    }

    await client.query("COMMIT");
    console.log(`Imported ${cameras.length} cameras.`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

importCameras().catch((error) => {
  console.error("Camera import failed:", error.message);
  process.exit(1);
});
