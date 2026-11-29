import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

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
          html: '<span>📍</span>',
          iconSize: [32, 32],
          iconAnchor: [16, 30],
        }),
      }).addTo(m);
    } else {
      marker.current.setLatLng([value.lat, value.lng]);
    }
  }, [value]);

  return <div ref={el} className="map" data-testid="map" />;
}
