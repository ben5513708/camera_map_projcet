const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");
require("dotenv").config();

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

app.get("/", (req, res) => {
  res.json({ message: "Road camera API is running" });
});

app.get("/api/cameras", async (req, res) => {
  try {
    const { north, south, east, west, q, limit } = req.query;
    const values = [];
    const where = ["source_id IS NOT NULL"];

    if (north && south && east && west) {
      values.push(Number(south), Number(north), Number(west), Number(east));
      where.push(
        `latitude BETWEEN $${values.length - 3} AND $${values.length - 2}`,
        `longitude BETWEEN $${values.length - 1} AND $${values.length}`
      );
    }

    if (q) {
      values.push(`%${q}%`);
      where.push(`name ILIKE $${values.length}`);
    }

    const safeLimit = Math.min(Number(limit) || 5000, 5000);
    values.push(safeLimit);

    const query = `
      SELECT
        id,
        source_id,
        name,
        road,
        city,
        latitude,
        longitude,
        stream_url,
        status,
        updated_at
      FROM cameras
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY latitude DESC, longitude ASC
      LIMIT $${values.length}
    `;

    const result = await pool.query(query, values);
    res.json(result.rows);
  } catch (error) {
    console.error("Failed to fetch cameras:", error);
    res.status(500).json({ message: "Failed to fetch cameras" });
  }
});

app.get("/api/cameras/summary", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT COUNT(*)::int AS total FROM cameras WHERE source_id IS NOT NULL"
    );
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Failed to fetch camera summary:", error);
    res.status(500).json({ message: "Failed to fetch camera summary" });
  }
});

app.listen(port, () => {
  console.log(`Backend running on http://localhost:${port}`);
});
