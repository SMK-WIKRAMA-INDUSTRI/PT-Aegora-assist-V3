'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { SearchHotelCard } from '@/lib/guestSearch';
import { formatCompactIDR, formatIDR } from '@/lib/geo';
import { useLanguage } from './LanguageContext';

interface HotelMapProps {
  centerLat: number;
  centerLng: number;
  centerLabel: string;
  hotels: SearchHotelCard[];
  highlightedHotelId: number | null;
  selectedHotelId: number | null;
  onHoverHotel?: (hotelId: number | null) => void;
  onSelectHotel?: (hotelId: number) => void;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  className?: string;
}

export default function HotelMap({
  centerLat,
  centerLng,
  centerLabel,
  hotels,
  highlightedHotelId,
  selectedHotelId,
  onHoverHotel,
  onSelectHotel,
  checkIn = '',
  checkOut = '',
  guests = 2,
  className = 'h-[480px] lg:h-[calc(100vh-180px)] w-full',
}: HotelMapProps) {
  const { isEn } = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const markersByHotelRef = useRef<Map<number, L.Marker>>(new Map());

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [centerLat, centerLng],
      zoom: 13,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-render center marker & hotel price markers when data or highlight changes
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    markersByHotelRef.current.clear();

    const boundsPoints: [number, number][] = [[centerLat, centerLng]];

    // Destination center pin
    const centerIcon = L.divIcon({
      className: 'aegora-center-pin',
      html: `<div style="display:inline-flex;align-items:center;gap:6px;background:#7E5C34;color:#FFF9F0;padding:5px 10px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:0.04em;white-space:nowrap;border:2px solid #FFFBF4;box-shadow:0 6px 16px rgba(38,35,29,0.28);transform:translate(-50%,-50%);"><span>&#9733;</span><span>${centerLabel} ${isEn ? 'Center' : 'Pusat'}</span></div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });

    L.marker([centerLat, centerLng], { icon: centerIcon, zIndexOffset: 200 })
      .bindPopup(
        `<div style="font-family:var(--font-body);min-width:160px;"><strong>${centerLabel}</strong><div style="font-size:12px;color:#625B4F;">${isEn ? 'Destination Reference Center' : 'Titik Pusat Destinasi'}</div></div>`
      )
      .addTo(group);

    // Hotel price markers
    for (const hotel of hotels) {
      if (typeof hotel.lat !== 'number' || typeof hotel.lng !== 'number') continue;
      boundsPoints.push([hotel.lat, hotel.lng]);

      const isActive = highlightedHotelId === hotel.id || selectedHotelId === hotel.id;
      const bgColor = isActive ? '#2F2C25' : '#FFFBF4';
      const fgColor = isActive ? '#FFF9F0' : '#26231D';
      const borderColor = isActive ? '#D6B88C' : '#8C806C';
      const scale = isActive ? 'scale(1.1)' : 'scale(1)';

      const priceText = formatCompactIDR(hotel.lowestNightlyRate);
      const icon = L.divIcon({
        className: 'aegora-price-pin',
        html: `<button type="button" style="display:inline-flex;align-items:center;gap:4px;background:${bgColor};color:${fgColor};border:2px solid ${borderColor};padding:6px 11px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap;box-shadow:0 8px 20px rgba(38,35,29,0.24);transform:translate(-50%,-50%) ${scale};transition:all 150ms ease;cursor:pointer;">${priceText}</button>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const query = new URLSearchParams();
      if (checkIn) query.set('checkIn', checkIn);
      if (checkOut) query.set('checkOut', checkOut);
      query.set('guests', String(guests));
      const detailHref = `/hotels/${encodeURIComponent(hotel.slug)}?${query.toString()}`;

      const distanceText = isEn ? hotel.distanceLabelEn : hotel.distanceLabelId;
      const popupHtml = `
        <div style="font-family:system-ui,sans-serif;width:220px;line-height:1.4;">
          ${hotel.imageUrl ? `<img src="${hotel.imageUrl}" alt="${hotel.name}" style="width:100%;height:96px;object-fit:cover;border-radius:8px;margin-bottom:8px;" />` : ''}
          <div style="font-weight:700;font-size:14px;color:#26231D;">${hotel.name}</div>
          <div style="font-size:11px;color:#625B4F;margin:3px 0 6px;">${distanceText}</div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:6px;border-top:1px solid #E2D6C4;">
            <span style="font-weight:700;font-size:12px;color:#7E5C34;">${formatIDR(hotel.lowestNightlyRate)} / ${isEn ? 'night' : 'malam'}</span>
            <a href="${detailHref}" style="background:#2F2C25;color:#FFF9F0;padding:5px 10px;border-radius:999px;font-size:11px;font-weight:600;text-decoration:none;">${isEn ? 'Select Room' : 'Pilih Kamar'}</a>
          </div>
        </div>
      `;

      const marker = L.marker([hotel.lat, hotel.lng], {
        icon,
        zIndexOffset: isActive ? 900 : 400,
      })
        .bindPopup(popupHtml)
        .addTo(group);

      marker.on('mouseover', () => onHoverHotel?.(hotel.id));
      marker.on('mouseout', () => onHoverHotel?.(null));
      marker.on('click', () => {
        onSelectHotel?.(hotel.id);
      });

      markersByHotelRef.current.set(hotel.id, marker);
    }

    if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 13);
    } else if (boundsPoints.length > 1) {
      const bounds = L.latLngBounds(boundsPoints);
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 14 });
    }
  }, [
    centerLat,
    centerLng,
    centerLabel,
    hotels,
    highlightedHotelId,
    selectedHotelId,
    isEn,
    checkIn,
    checkOut,
    guests,
    onHoverHotel,
    onSelectHotel,
  ]);

  // Open popup smoothly if a hotel card was explicitly selected from the list
  useEffect(() => {
    if (!selectedHotelId) return;
    const marker = markersByHotelRef.current.get(selectedHotelId);
    if (marker && mapRef.current) {
      marker.openPopup();
    }
  }, [selectedHotelId]);

  return (
    <div className={`relative rounded-[var(--r-md)] overflow-hidden border border-[var(--border)] shadow-[var(--shadow-soft)] bg-[var(--sand)] ${className}`}>
      <div ref={containerRef} className="w-full h-full z-10" />
    </div>
  );
}
