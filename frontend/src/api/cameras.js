const API_URL = 'http://localhost:3000/api/cameras'

export async function fetchCameras({ bounds, search, limit = 5000 } = {}) {
  const params = new URLSearchParams()

  if (bounds) {
    params.set('north', bounds.north)
    params.set('south', bounds.south)
    params.set('east', bounds.east)
    params.set('west', bounds.west)
  }

  if (search) {
    params.set('q', search)
  }

  params.set('limit', limit)

  const response = await fetch(`${API_URL}?${params.toString()}`)

  if (!response.ok) {
    throw new Error('Failed to fetch cameras')
  }

  return response.json()
}
