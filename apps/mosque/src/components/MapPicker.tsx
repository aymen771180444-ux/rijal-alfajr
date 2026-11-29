import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/** Gold map pin (inline SVG, crisp on every platform; no emoji). */
const PIN_SVG =
  '<svg width="34" height="44" viewBox="0 0 34 44" aria-hidden="true"><path d="M17 43s15-14.2 15-26A15 15 0 0 0 2 17c0 11.8 15 26 15 26z" fill="#f2c14e" stroke="#0b1d3a" stroke-width="2"/><circle cx="17" cy="17" r="5.5" fill="#0b1d3a"/></svg>';

interface Props {
  center: [number, number, number];
  value: { lat: number; lng: number } | null;
  onChange: (v: { lat: number; lng: number }) => void;
}

/** Leaflet map with OpenStreetMap tiles; tap to place a single pin. */
export function MapPicker({ center, value, onChange }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!el.current) return;
    const m = L.map(el.current, { zoomControl: true }).setView([center[0], center[1]], center[2]);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(m);
    m.on('click', (e: L.LeafletMouseEvent) =>
      onChangeRef.current({ lat: e.latlng.lat, lng: e.latlng.lng }),
    );
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
      marker.current = null;
    };
    // The map is created once; center changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!value) map.current?.setView([center[0], center[1]], center[2]);
  }, [center, value]);

  useEffect(() => {
    const m = map.current;
    if (!m || !value) return;
    if (!marker.current) {
      marker.current = L.marker([value.lat, value.lng], {
        icon: L.divIcon({
          className: 'map-pin',
          html: PIN_SVG,
          iconSize: [34, 44],
          iconAnchor: [17, 42],
        }),
      }).addTo(m);
    } else {
      marker.current.setLatLng([value.lat, value.lng]);
    }
    // A pin from "use my location" may be off screen: bring it into view.
    if (!m.getBounds().contains([value.lat, value.lng])) {
      m.setView([value.lat, value.lng], Math.max(m.getZoom(), 16));
    }
  }, [value]);

  return <div ref={el} className="map" data-testid="map" />;
}
