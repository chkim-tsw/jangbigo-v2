declare namespace L {
  function map(element: HTMLElement, options?: Record<string, unknown>): Map
  function tileLayer(urlTemplate: string, options?: Record<string, unknown>): TileLayer
  function marker(latlng: [number, number], options?: Record<string, unknown>): Marker
  function divIcon(options: Record<string, unknown>): DivIcon
  function latLngBounds(latlngs: [number, number][]): LatLngBounds

  interface Map {
    remove(): void
    fitBounds(bounds: LatLngBounds, options?: Record<string, unknown>): this
    setView(center: [number, number], zoom: number): this
  }

  interface TileLayer {
    addTo(map: Map): this
  }

  interface Marker {
    addTo(map: Map): this
    bindPopup(content: string): this
    remove(): void
  }

  interface DivIcon {}

  interface LatLngBounds {
    extend(latlng: [number, number]): this
  }
}
