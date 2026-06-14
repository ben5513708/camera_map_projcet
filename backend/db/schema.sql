CREATE TABLE IF NOT EXISTS cameras (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  road VARCHAR(100),
  city VARCHAR(50),
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  stream_url TEXT,
  status VARCHAR(20) DEFAULT 'unknown',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO cameras
  (name, road, city, latitude, longitude, stream_url, status)
VALUES
  ('Civic Blvd Camera', 'Civic Blvd', 'Taipei', 25.0450, 121.5310, 'https://example.com/cam1', 'online'),
  ('Xinyi Rd Camera', 'Xinyi Rd', 'Taipei', 25.0330, 121.5654, 'https://example.com/cam2', 'offline')
ON CONFLICT DO NOTHING;
