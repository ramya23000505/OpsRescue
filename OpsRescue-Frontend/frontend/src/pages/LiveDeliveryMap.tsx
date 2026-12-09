import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, AlertTriangle, Compass, Layers, MapPin, Navigation, RefreshCw, ShieldAlert, Truck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { KpiCard, PageHeading, SeverityBadge, StatusBadge } from '../components/UI';
import {
  Map,
  MapControls,
  MapMarker,
  MapRoute,
  MarkerContent,
  MarkerLabel,
  MarkerPopup,
  MarkerTooltip,
  type MapRef,
} from '../components/ui/map';
import { useApp } from '../context/AppContext';
import {
  SIGNALR_REFRESH_EVENT,
  apiGetLiveDeliveryMap,
  type LiveDeliveryMapResponse,
  type LiveMapDelivery,
} from '../services/api';

import type { Severity } from '../types';

type MapFilter = 'all' | 'critical' | 'recovery' | 'pending';

const INDIA_CENTER: [number, number] = [78.4, 19.2];
const INDIA_ZOOM = 4.6;

function routeColor(delivery: LiveMapDelivery): string {
  if (delivery.status.toLowerCase() === 'resolved') return '#24a148';
  if (delivery.activeRecovery || ['dispatched', 'mitigating'].includes(delivery.status.toLowerCase())) return '#0f62fe';
  if (delivery.isCritical) return '#da1e28';
  return '#d97706';
}

function pinClass(delivery: LiveMapDelivery): string {
  if (delivery.status.toLowerCase() === 'resolved') return 'ops-map-pin ops-map-pin-resolved';
  if (delivery.activeRecovery || ['dispatched', 'mitigating'].includes(delivery.status.toLowerCase())) return 'ops-map-pin ops-map-pin-recovery';
  if (delivery.isCritical) return 'ops-map-pin ops-map-pin-critical';
  return 'ops-map-pin ops-map-pin-high';
}

export function LiveDeliveryMap() {
  const { selectedIncidentId, setSelectedIncidentId } = useApp();
  const navigate = useNavigate();
  const mapRef = useRef<MapRef>(null);

  const [mapData, setMapData] = useState<LiveDeliveryMapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<MapFilter>('all');
  const [mapTheme, setMapTheme] = useState<'light' | 'dark'>('light');
  const [activeId, setActiveId] = useState<string>(selectedIncidentId);

  const fetchMap = useCallback(async () => {
    try {
      const res = await apiGetLiveDeliveryMap();
      setMapData(res);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load live delivery map.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchMap();
  }, [fetchMap]);

  useEffect(() => {
    const onSignalR = () => {
      void fetchMap();
    };
    window.addEventListener(SIGNALR_REFRESH_EVENT, onSignalR);
    return () => window.removeEventListener(SIGNALR_REFRESH_EVENT, onSignalR);
  }, [fetchMap]);

  const deliveries = useMemo(() => {
    const list = mapData?.deliveries ?? [];
    return list.filter((d) => {
      if (filter === 'critical') return d.isCritical;
      if (filter === 'recovery') return Boolean(d.activeRecovery) || ['dispatched', 'mitigating'].includes(d.status.toLowerCase());
      if (filter === 'pending') return ['active triage', 'action required', 'pending approval', 'investigating'].includes(d.status.toLowerCase());
      return true;
    });
  }, [mapData, filter]);

  const selectedDelivery = useMemo(
    () => deliveries.find((d) => d.incidentId === activeId) ?? deliveries[0] ?? null,
    [deliveries, activeId],
  );

  const focusDelivery = (delivery: LiveMapDelivery) => {
    setActiveId(delivery.incidentId);
    setSelectedIncidentId(delivery.incidentId);
    mapRef.current?.flyTo({
      center: delivery.currentCoords,
      zoom: 6.8,
      duration: 900,
    });
  };

  const resetView = () => {
    mapRef.current?.flyTo({
      center: INDIA_CENTER,
      zoom: INDIA_ZOOM,
      duration: 800,
    });
  };

  const openModule = (incidentId: string, path: string) => {
    setSelectedIncidentId(incidentId);
    navigate(path);
  };

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="LIVE GEOSPATIAL TRACKING · MAPCN.DEV"
        title="Live Delivery & Critical Incident Map"
        description="Track live shipment corridors, critical P1 alerts, SLA buffers, and dispatched recovery units in real time."
        actions={(
          <>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => setMapTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
            >
              <Layers size={15} /> {mapTheme === 'light' ? 'Dark Basemap' : 'Light Basemap'}
            </button>
            <button className="button button-secondary" type="button" onClick={resetView}>
              <Compass size={15} /> Center India
            </button>
            <button className="button button-primary" type="button" onClick={() => void fetchMap()} disabled={loading}>
              <RefreshCw size={15} className={loading ? 'spin' : ''} /> Sync Live Map
            </button>
          </>
        )}
      />

      <section className="kpi-grid" aria-label="Live map summary metrics">
        <KpiCard label="TRACKED DELIVERIES" value={String(mapData?.totalTracked ?? 0).padStart(2, '0')} detail="Active monitored corridors" icon={Navigation} tone="blue" />
        <KpiCard label="CRITICAL (P1) ALERTS" value={String(mapData?.criticalCount ?? 0).padStart(2, '0')} detail="Pulsing red markers on map" icon={ShieldAlert} tone="red" />
        <KpiCard label="IN-FLIGHT RECOVERIES" value={String(mapData?.inRecoveryCount ?? 0).padStart(2, '0')} detail="Relief units dispatched" icon={Truck} tone="yellow" />
        <KpiCard label="LAST TELEMETRY SYNC" value={mapData ? new Date(mapData.syncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'} detail="Auto-synced via SignalR" icon={Activity} tone="green" />
      </section>

      {error && (
        <div className="role-dashboard-error" role="alert">
          <strong>Live Map Notice</strong>
          <span>{error}</span>
        </div>
      )}

      <section className="panel" style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div className="tab-row" role="tablist" aria-label="Map delivery filters" style={{ borderBottom: 'none', padding: 0 }}>
          <button className={`queue-tab ${filter === 'all' ? 'queue-tab-active' : ''}`} onClick={() => setFilter('all')}>
            All Corridors<span>{mapData?.totalTracked ?? 0}</span>
          </button>
          <button className={`queue-tab ${filter === 'critical' ? 'queue-tab-active' : ''}`} onClick={() => setFilter('critical')}>
            Critical P1<span>{mapData?.criticalCount ?? 0}</span>
          </button>
          <button className={`queue-tab ${filter === 'recovery' ? 'queue-tab-active' : ''}`} onClick={() => setFilter('recovery')}>
            In Recovery<span>{mapData?.inRecoveryCount ?? 0}</span>
          </button>
          <button className={`queue-tab ${filter === 'pending' ? 'queue-tab-active' : ''}`} onClick={() => setFilter('pending')}>
            Needs Action<span>{(mapData?.deliveries ?? []).filter((d) => ['active triage', 'action required', 'pending approval', 'investigating'].includes(d.status.toLowerCase())).length}</span>
          </button>
        </div>
        {selectedDelivery && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
            <MapPin size={14} color="#0f62fe" />
            <strong>Focused: {selectedDelivery.incidentId} ({selectedDelivery.shipmentId})</strong>
            <SeverityBadge severity={selectedDelivery.severity as Severity} />
            <StatusBadge status={selectedDelivery.status} />
          </div>
        )}
      </section>

      <section className="ops-map-shell">
        <aside className="panel ops-map-list" aria-label="Tracked shipments">
          <div className="panel-heading" style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)' }}>
            <div>
              <h2>Live Shipment Feed</h2>
              <p>{deliveries.length} corridors matching filter</p>
            </div>
          </div>

          {deliveries.map((d) => {
            const isSelected = selectedDelivery?.incidentId === d.incidentId;
            return (
              <button
                key={d.incidentId}
                type="button"
                className={`ops-map-card ${isSelected ? 'ops-map-card-active' : ''} ${d.isCritical ? 'ops-map-card-critical' : ''}`}
                onClick={() => focusDelivery(d)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong>{d.incidentId} · {d.shipmentId}</strong>
                  <SeverityBadge severity={d.severity as Severity} />
                </div>
                <div style={{ fontSize: 12, fontWeight: 500 }}>{d.title}</div>
                <div style={{ fontSize: 11, color: 'var(--muted)' }}>{d.routeLabel}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, fontSize: 11 }}>
                  <StatusBadge status={d.status} />
                  <span style={{ color: d.isCritical ? '#da1e28' : 'var(--muted)', fontWeight: 600 }}>
                    Buffer: {d.slaBufferFormatted}
                  </span>
                </div>
                {d.activeRecovery && (
                  <div style={{ fontSize: 10, color: '#0f62fe', marginTop: 2 }}>
                    Rescue Unit: {d.activeRecovery.vehicleId} ({d.activeRecovery.status})
                  </div>
                )}
              </button>
            );
          })}

          {!loading && deliveries.length === 0 && (
            <div className="empty-state" style={{ padding: 24 }}>No deliveries match the selected filter.</div>
          )}
        </aside>

        <div className="ops-map-canvas">
          <div className="ops-map-container">
            <Map
              ref={mapRef}
              center={INDIA_CENTER}
              zoom={INDIA_ZOOM}
              theme={mapTheme}
            >
              <MapControls position="top-right" showZoom showCompass showFullscreen />

              {deliveries.map((d) => {
                const color = routeColor(d);
                const isSelected = selectedDelivery?.incidentId === d.incidentId;
                return (
                  <div key={d.incidentId}>
                    {/* Corridor route polyline */}
                    {d.routeCoordinates.length >= 2 && (
                      <MapRoute
                        id={`route-${d.incidentId}`}
                        coordinates={d.routeCoordinates}
                        color={color}
                        width={isSelected ? 5 : 3}
                        opacity={isSelected ? 0.95 : 0.7}
                        onClick={() => focusDelivery(d)}
                      />
                    )}

                    {/* Origin Hub Pin */}
                    <MapMarker longitude={d.originCoords[0]} latitude={d.originCoords[1]}>
                      <MarkerContent>
                        <div className="ops-map-pin ops-map-pin-hub" title={d.originName} />
                      </MarkerContent>
                      <MarkerTooltip>{d.originName} (Origin)</MarkerTooltip>
                    </MapMarker>

                    {/* Destination Hub Pin */}
                    <MapMarker longitude={d.destinationCoords[0]} latitude={d.destinationCoords[1]}>
                      <MarkerContent>
                        <div className="ops-map-pin ops-map-pin-hub" title={d.destinationName} />
                      </MarkerContent>
                      <MarkerTooltip>{d.destinationName} (Destination)</MarkerTooltip>
                    </MapMarker>

                    {/* Active Shipment / Incident Marker */}
                    <MapMarker
                      longitude={d.currentCoords[0]}
                      latitude={d.currentCoords[1]}
                      onClick={() => focusDelivery(d)}
                    >
                      <MarkerContent>
                        <div className={pinClass(d)}>
                          {d.isCritical && <span className="ops-map-pulse" />}
                          {d.isCritical ? <AlertTriangle size={14} /> : <Truck size={14} />}
                        </div>
                        <MarkerLabel position="bottom">
                          <span style={{ background: 'rgba(255,255,255,0.92)', padding: '1px 5px', border: '1px solid #d0d7de', fontSize: 10, fontWeight: 600 }}>
                            {d.shipmentId}
                          </span>
                        </MarkerLabel>
                      </MarkerContent>

                      <MarkerTooltip>
                        <strong>{d.incidentId}</strong> · {d.shipmentId} ({d.severity})
                      </MarkerTooltip>

                      <MarkerPopup closeButton>
                        <div style={{ minWidth: 230, fontSize: 12, lineHeight: 1.45 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                            <strong>{d.incidentId} · {d.shipmentId}</strong>
                            <SeverityBadge severity={d.severity as Severity} />
                          </div>
                          <div style={{ fontWeight: 600, marginBottom: 4 }}>{d.title}</div>
                          <div style={{ color: '#525252', marginBottom: 6 }}>{d.routeLabel}</div>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, fontSize: 11, borderTop: '1px solid #e0e0e0', paddingTop: 6 }}>
                            <span>Status: <strong>{d.status}</strong></span>
                            <span>SLA: <strong>{d.slaBufferFormatted}</strong></span>
                            <span>Vehicle: <strong>{d.vehicleId}</strong></span>
                            <span>Risk: <strong>{d.revenueAtRiskFormatted}</strong></span>
                          </div>
                          <div style={{ fontSize: 11, marginTop: 4, color: '#0f62fe' }}>
                            Telemetry: {d.temperatureStatus}
                          </div>
                          {d.activeRecovery && (
                            <div style={{ fontSize: 11, marginTop: 4, padding: '4px 6px', background: '#edf5ff', border: '1px solid #a6c8ff' }}>
                              Recovery: <strong>{d.activeRecovery.vehicleId}</strong> · ETA {d.activeRecovery.etaFormatted}
                            </div>
                          )}
                          <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="button button-primary button-small"
                              onClick={() => openModule(d.incidentId, '/incidents')}
                            >
                              Incident Dossier
                            </button>
                            <button
                              type="button"
                              className="button button-secondary button-small"
                              onClick={() => openModule(d.incidentId, '/integrations/recovery-execution')}
                            >
                              Execution
                            </button>
                          </div>
                        </div>
                      </MarkerPopup>
                    </MapMarker>

                    {/* Active Recovery Relief Unit Marker */}
                    {d.activeRecovery && (
                      <MapMarker longitude={d.activeRecovery.coords[0]} latitude={d.activeRecovery.coords[1]}>
                        <MarkerContent>
                          <div className="ops-map-pin ops-map-pin-recovery" style={{ width: 24, height: 24 }}>
                            <Navigation size={12} />
                          </div>
                        </MarkerContent>
                        <MarkerTooltip>
                          Relief Unit {d.activeRecovery.vehicleId} ({d.activeRecovery.status} · ETA {d.activeRecovery.etaFormatted})
                        </MarkerTooltip>
                      </MapMarker>
                    )}
                  </div>
                );
              })}
            </Map>
          </div>

          <div className="ops-map-legend" aria-label="Map status legend">
            <span className="ops-map-legend-item"><i className="ops-map-dot" style={{ background: '#da1e28' }} /> Critical P1 (Pulsing)</span>
            <span className="ops-map-legend-item"><i className="ops-map-dot" style={{ background: '#d97706' }} /> High P2 / Delay</span>
            <span className="ops-map-legend-item"><i className="ops-map-dot" style={{ background: '#0f62fe' }} /> Dispatched / Recovery</span>
            <span className="ops-map-legend-item"><i className="ops-map-dot" style={{ background: '#24a148' }} /> Resolved</span>
          </div>
        </div>
      </section>
    </div>
  );
}
