import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import type { Asset } from '../../api/assets.api';

interface GisMapProps {
  center: [number, number]; // [longitude, latitude]
  zoom?: number;
  boundaryGeoJson?: any;
  assets?: Asset[];
  onMarkerClick?: (asset: Asset) => void;
  height?: string;
}

export default function GisMap({
  center,
  zoom = 12,
  boundaryGeoJson,
  assets = [],
  onMarkerClick,
  height = '400px',
}: GisMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    // OpenStreetMap basic style
    const osmStyle: maplibregl.StyleSpecification = {
      version: 8,
      sources: {
        'osm-tiles': {
          type: 'raster',
          tiles: [
            'https://a.tile.openstreetmap.org/{z}/{x}/{y}.png',
            'https://b.tile.openstreetmap.org/{z}/{x}/{y}.png',
            'https://c.tile.openstreetmap.org/{z}/{x}/{y}.png',
          ],
          tileSize: 256,
          attribution: '© OpenStreetMap contributors',
        },
      },
      layers: [
        {
          id: 'osm-layer',
          type: 'raster',
          source: 'osm-tiles',
          minzoom: 0,
          maxzoom: 19,
        },
      ],
    };

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: osmStyle,
      center: center,
      zoom: zoom,
    });

    map.addControl(new maplibregl.NavigationControl(), 'top-right');
    mapRef.current = map;

    map.on('load', () => {
      // Add source for project boundary
      if (boundaryGeoJson) {
        map.addSource('boundary-source', {
          type: 'geojson',
          data: boundaryGeoJson,
        });

        // Add fill layer
        map.addLayer({
          id: 'boundary-fill',
          type: 'fill',
          source: 'boundary-source',
          paint: {
            'fill-color': '#3b82f6',
            'fill-opacity': 0.1,
          },
        });

        // Add line border layer
        map.addLayer({
          id: 'boundary-line',
          type: 'line',
          source: 'boundary-source',
          paint: {
            'line-color': '#2563eb',
            'line-width': 2.5,
          },
        });

        // Fit map bounds to boundary
        try {
          const coordinates = boundaryGeoJson.coordinates?.[0] || [];
          if (coordinates.length > 0) {
            const bounds = coordinates.reduce(
              (acc: maplibregl.LngLatBounds, coord: [number, number]) => {
                return acc.extend(coord);
              },
              new maplibregl.LngLatBounds(coordinates[0], coordinates[0])
            );
            map.fitBounds(bounds, { padding: 40 });
          }
        } catch (e) {
          console.error('Error fitting bounds to GeoJSON', e);
        }
      }

      // Add source for assets
      const features = assets.map((asset) => ({
        type: 'Feature' as const,
        geometry: asset.location,
        properties: {
          id: asset.id,
          code: asset.assetCode,
          type: asset.assetType?.code || 'UNKNOWN',
          color: asset.assetType?.colorHex || '#94a3b8',
          status: asset.status,
        },
      }));

      map.addSource('assets-source', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features,
        },
      });

      // Render assets as circle layer
      map.addLayer({
        id: 'assets-layer',
        type: 'circle',
        source: 'assets-source',
        paint: {
          'circle-radius': 7,
          'circle-color': ['get', 'color'],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
        },
      });

      // Asset layer interactions
      map.on('click', 'assets-layer', (e) => {
        const rendered = map.queryRenderedFeatures(e.point, { layers: ['assets-layer'] });
        if (rendered.length > 0 && onMarkerClick) {
          const id = rendered[0].properties?.id;
          const clickedAsset = assets.find((a) => a.id === id);
          if (clickedAsset) {
            onMarkerClick(clickedAsset);
          }
        }
      });

      map.on('mouseenter', 'assets-layer', () => {
        map.getCanvas().style.cursor = 'pointer';
      });

      map.on('mouseleave', 'assets-layer', () => {
        map.getCanvas().style.cursor = '';
      });
    });

    return () => {
      map.remove();
    };
  }, []);

  // Update assets layer when assets change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;

    const source = map.getSource('assets-source') as maplibregl.GeoJSONSource;
    if (source) {
      const features = assets.map((asset) => ({
        type: 'Feature' as const,
        geometry: asset.location,
        properties: {
          id: asset.id,
          code: asset.assetCode,
          type: asset.assetType?.code || 'UNKNOWN',
          color: asset.assetType?.colorHex || '#94a3b8',
          status: asset.status,
        },
      }));

      source.setData({
        type: 'FeatureCollection',
        features,
      });
    }
  }, [assets]);

  // Update boundary when boundaryGeoJson changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded() || !boundaryGeoJson) return;

    let source = map.getSource('boundary-source') as maplibregl.GeoJSONSource;
    if (!source) {
      // Add boundary if it didn't exist
      map.addSource('boundary-source', {
        type: 'geojson',
        data: boundaryGeoJson,
      });
      map.addLayer({
        id: 'boundary-fill',
        type: 'fill',
        source: 'boundary-source',
        paint: {
          'fill-color': '#3b82f6',
          'fill-opacity': 0.1,
        },
      });
      map.addLayer({
        id: 'boundary-line',
        type: 'line',
        source: 'boundary-source',
        paint: {
          'line-color': '#2563eb',
          'line-width': 2.5,
        },
      });
      source = map.getSource('boundary-source') as maplibregl.GeoJSONSource;
    } else {
      source.setData(boundaryGeoJson);
    }

    try {
      const coordinates = boundaryGeoJson.coordinates?.[0] || [];
      if (coordinates.length > 0) {
        const bounds = coordinates.reduce(
          (acc: maplibregl.LngLatBounds, coord: [number, number]) => {
            return acc.extend(coord);
          },
          new maplibregl.LngLatBounds(coordinates[0], coordinates[0])
        );
        map.fitBounds(bounds, { padding: 40 });
      }
    } catch (e) {
      console.error('Error fitting bounds to updated GeoJSON', e);
    }
  }, [boundaryGeoJson]);

  // Handle center changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({ center: center, zoom: zoom });
  }, [center, zoom]);

  return (
    <div
      ref={mapContainerRef}
      style={{ height, width: '100%' }}
      className="rounded-2xl border border-slate-200 shadow-sm overflow-hidden bg-slate-100"
    />
  );
}
