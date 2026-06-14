import { useEffect, useMemo, useState } from 'react'
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'

const CLUSTER_GRID_SIZE = 80
const CLUSTER_MAX_ZOOM = 14
const CAMERA_REFRESH_MS = 7000

const cameraIcon = L.divIcon({
  className: 'camera-marker',
  html: '<span>&#128248;</span>',
  iconSize: [34, 34],
  iconAnchor: [17, 17],
  popupAnchor: [0, -18],
})

const selectedCameraIcon = L.divIcon({
  className: 'camera-marker camera-marker-selected',
  html: '<span>&#128248;</span>',
  iconSize: [34, 34],
  iconAnchor: [17, 17],
  popupAnchor: [0, -18],
})

function createClusterIcon(count) {
  return L.divIcon({
    className: 'camera-cluster',
    html: `<span>${count}</span>`,
    iconSize: [42, 42],
    iconAnchor: [21, 21],
  })
}

function toBoundsPayload(bounds) {
  return {
    north: bounds.getNorth().toFixed(6),
    south: bounds.getSouth().toFixed(6),
    east: bounds.getEast().toFixed(6),
    west: bounds.getWest().toFixed(6),
  }
}

function BoundsWatcher({ onBoundsChange, onViewChange }) {
  const map = useMap()

  function sendView() {
    onBoundsChange(toBoundsPayload(map.getBounds()))
    onViewChange({
      bounds: map.getBounds(),
      zoom: map.getZoom(),
    })
  }

  useEffect(() => {
    sendView()
  }, [])

  useMapEvents({
    moveend: sendView,
    zoomend: sendView,
  })

  return null
}

function buildClusters(cameras, map, zoom) {
  if (!map || zoom >= CLUSTER_MAX_ZOOM) {
    return cameras.map((camera) => ({
      type: 'camera',
      id: camera.source_id || camera.id,
      camera,
      position: [Number(camera.latitude), Number(camera.longitude)],
    }))
  }

  const groups = new Map()

  for (const camera of cameras) {
    const position = L.latLng(Number(camera.latitude), Number(camera.longitude))
    const point = map.latLngToLayerPoint(position)
    const key = `${Math.floor(point.x / CLUSTER_GRID_SIZE)}:${Math.floor(point.y / CLUSTER_GRID_SIZE)}`

    if (!groups.has(key)) {
      groups.set(key, {
        type: 'cluster',
        id: key,
        cameras: [],
        latTotal: 0,
        lngTotal: 0,
      })
    }

    const group = groups.get(key)
    group.cameras.push(camera)
    group.latTotal += position.lat
    group.lngTotal += position.lng
  }

  return Array.from(groups.values()).map((group) => {
    if (group.cameras.length === 1) {
      const camera = group.cameras[0]
      return {
        type: 'camera',
        id: camera.source_id || camera.id,
        camera,
        position: [Number(camera.latitude), Number(camera.longitude)],
      }
    }

    return {
      ...group,
      id: `cluster-${group.id}`,
      position: [
        group.latTotal / group.cameras.length,
        group.lngTotal / group.cameras.length,
      ],
    }
  })
}

function withRefreshToken(url, token) {
  const separator = url.includes('?') ? '&' : '?'
  return `${url}${separator}_refresh=${token}`
}

function CameraFeed({ camera }) {
  const [refreshToken, setRefreshToken] = useState(Date.now())

  useEffect(() => {
    const timer = setInterval(() => {
      setRefreshToken(Date.now())
    }, CAMERA_REFRESH_MS)

    return () => clearInterval(timer)
  }, [camera.stream_url])

  return (
    <img
      className="camera-feed"
      src={withRefreshToken(camera.stream_url, refreshToken)}
      alt={camera.name}
      loading="lazy"
      onError={() => setRefreshToken(Date.now())}
    />
  )
}

function CameraMarkers({ cameras, view }) {
  const map = useMap()
  const [selectedId, setSelectedId] = useState(null)
  const items = useMemo(
    () => buildClusters(cameras, map, view.zoom),
    [cameras, map, view.zoom, view.bounds]
  )

  function zoomToCluster(cluster) {
    const bounds = L.latLngBounds(
      cluster.cameras.map((camera) => [
        Number(camera.latitude),
        Number(camera.longitude),
      ])
    )

    map.fitBounds(bounds, {
      maxZoom: CLUSTER_MAX_ZOOM + 1,
      padding: [36, 36],
    })
  }

  return items.map((item) => {
    if (item.type === 'cluster') {
      return (
        <Marker
          key={item.id}
          icon={createClusterIcon(item.cameras.length)}
          position={item.position}
          eventHandlers={{ click: () => zoomToCluster(item) }}
        />
      )
    }

    const { camera } = item

    return (
      <Marker
        key={item.id}
        icon={selectedId === item.id ? selectedCameraIcon : cameraIcon}
        position={item.position}
        eventHandlers={{
          popupopen: () => setSelectedId(item.id),
          popupclose: () => setSelectedId((currentId) => (
            currentId === item.id ? null : currentId
          )),
        }}
      >
        <Popup maxWidth={520} minWidth={420}>
          <div className="camera-popup">
            <strong>{camera.name}</strong>
            <CameraFeed camera={camera} />
          </div>
        </Popup>
      </Marker>
    )
  })
}

function CameraMap({ cameras, onBoundsChange }) {
  const [view, setView] = useState({ bounds: null, zoom: 8 })

  return (
    <section className="map-frame">
      <MapContainer
        center={[23.8, 121.0]}
        zoom={8}
        scrollWheelZoom
        className="camera-map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <BoundsWatcher onBoundsChange={onBoundsChange} onViewChange={setView} />
        <CameraMarkers cameras={cameras} view={view} />
      </MapContainer>
    </section>
  )
}

export default CameraMap
