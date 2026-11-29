import type { DemoState, EventRecord, Incident, TimelineEntry } from '../types';

export const initialEvents: EventRecord[] = [
  {
    id: 'EVT-9401', time: '10:25 AM', title: 'Critical Shipment Delay', shipmentId: 'SHP-1042',
    cargo: 'Cold Pharma Vaccines', quantity: '2,400 Vials', route: 'Chennai → BLR NH-48 KM 142.4',
    severity: 'P1 CRITICAL', status: 'Active Triage', origin: 'IoT Fleet Sensor • NH-48 Corridor', rule: 'STALL-02', incidentId: 'INC-1001',
  },
  {
    id: 'EVT-9398', time: '10:18 AM', title: 'Route Blockage Detected', shipmentId: 'SHP-1058',
    cargo: 'Electronics Components', quantity: '840 Units', route: 'Mumbai → Pune',
    severity: 'P2 HIGH', status: 'Pending Triage', origin: 'Traffic Intelligence Feed', rule: 'BLOCK-03', incidentId: 'INC-1002',
  },
  {
    id: 'EVT-9394', time: '10:12 AM', title: 'Vehicle Stalled', shipmentId: 'SHP-1081',
    cargo: 'Consumer Goods', quantity: '320 Cartons', route: 'Delhi → Jaipur',
    severity: 'P2 HIGH', status: 'Pending Triage', origin: 'IoT Fleet Sensor', rule: 'STALL-02', incidentId: 'INC-1003',
  },
  {
    id: 'EVT-9389', time: '09:56 AM', title: 'Temperature Excursion', shipmentId: 'SHP-1103',
    cargo: 'Biologics', quantity: '180 Packs', route: 'BLR → Coimbatore',
    severity: 'P1 CRITICAL', status: 'Triaged', origin: 'Reefer Temperature Sensor', rule: 'TEMP-01', incidentId: 'INC-1004',
  },
  {
    id: 'EVT-9382', time: '09:41 AM', title: 'Supplier Handoff Delay', shipmentId: 'SHP-1092',
    cargo: 'Medical Supplies', quantity: '60 Cases', route: 'Vizag → Hyderabad',
    severity: 'P2 HIGH', status: 'Pending Triage', origin: 'Partner EDI Feed', rule: 'DWELL-04', incidentId: 'INC-1005',
  },
  {
    id: 'EVT-9376', time: '09:28 AM', title: 'Unplanned Dwell Time', shipmentId: 'SHP-1074',
    cargo: 'Fresh Produce', quantity: '1,200 Crates', route: 'Nashik → Mumbai',
    severity: 'P3 MEDIUM', status: 'Pending Triage', origin: 'Geofence Telemetry', rule: 'DWELL-04',
  },
];

export const initialIncidents: Incident[] = [
  {
    id: 'INC-1001', title: 'Cold-Chain Delay', shipmentId: 'SHP-1042', route: 'Chennai → Bengaluru NH-48 KM 142.4',
    severity: 'P1 CRITICAL', status: 'Active Triage', eventId: 'EVT-9401', type: 'Cold-Chain Delay',
    carrier: 'BlueDart Express', driver: 'S. Murugan', vehicle: 'KA-01-HH-9912', cargo: 'Cold-Chain @ 2°C–8°C, Apollo BLR Vaccines',
    cargoValue: '₹48.5 Lakhs', contractualRisk: '₹1.84 Cr', targetSla: '11:30 AM IST', slaBuffer: '38 mins',
    createdAt: '10:28 AM', rootCause: 'Vehicle speed anomaly detected on NH-48; carrier confirmation pending.',
  },
  {
    id: 'INC-1002', title: 'Route Blockage', shipmentId: 'SHP-1058', route: 'Mumbai → Pune',
    severity: 'P2 HIGH', status: 'Action Required', eventId: 'EVT-9398', type: 'Route Blockage',
    carrier: 'SafeMove Logistics', driver: 'A. Patil', vehicle: 'MH-12-XY-7401', cargo: 'Electronics Components',
    cargoValue: '₹16.2 Lakhs', contractualRisk: '₹42.0 Lakhs', targetSla: '12:10 PM IST', slaBuffer: '1 hr 12 mins',
    createdAt: '10:18 AM', rootCause: 'Highway diversion reported near Lonavala; alternate route review required.',
  },
  {
    id: 'INC-1003', title: 'Stalled Vehicle', shipmentId: 'SHP-1081', route: 'Delhi → Jaipur',
    severity: 'P2 HIGH', status: 'Investigating', eventId: 'EVT-9394', type: 'Stalled Vehicle',
    carrier: 'NorthStar Freight', driver: 'R. Kumar', vehicle: 'DL-01-AB-6802', cargo: 'Consumer Goods',
    cargoValue: '₹9.8 Lakhs', contractualRisk: '₹28.0 Lakhs', targetSla: '01:00 PM IST', slaBuffer: '2 hrs 4 mins',
    createdAt: '10:12 AM', rootCause: 'Telematics shows repeated idle state; driver contact in progress.',
  },
  {
    id: 'INC-1004', title: 'Temperature Excursion', shipmentId: 'SHP-1103', route: 'BLR → Coimbatore',
    severity: 'P1 CRITICAL', status: 'Mitigating', eventId: 'EVT-9389', type: 'Temperature Excursion',
    carrier: 'BlueDart Express', driver: 'M. Anand', vehicle: 'KA-05-MN-2381', cargo: 'Biologics',
    cargoValue: '₹32.4 Lakhs', contractualRisk: '₹76.0 Lakhs', targetSla: '12:00 PM IST', slaBuffer: '55 mins',
    createdAt: '09:56 AM', rootCause: 'Reefer unit fluctuated above set point; cold-chain transfer initiated.',
  },
  {
    id: 'INC-1005', title: 'Supplier Handoff Delay', shipmentId: 'SHP-1092', route: 'Vizag → Hyderabad',
    severity: 'P2 HIGH', status: 'Pending Approval', eventId: 'EVT-9382', type: 'Supplier Handoff Delay',
    carrier: 'Coastal Cargo', driver: 'P. Rao', vehicle: 'AP-31-QR-4188', cargo: 'Medical Supplies',
    cargoValue: '₹12.6 Lakhs', contractualRisk: '₹31.0 Lakhs', targetSla: '02:15 PM IST', slaBuffer: '2 hrs 40 mins',
    createdAt: '09:41 AM', rootCause: 'Supplier dispatch confirmation delayed; approval requested for reallocation.',
  },
];

export const initialTimelines: Record<string, TimelineEntry[]> = {
  'INC-1001': [
    { id: 't1', time: '10:25 AM', title: 'Anomaly Detected', detail: 'Fleet sensor detected an unexpected slowdown on NH-48.', tone: 'critical' },
    { id: 't2', time: '10:27 AM', title: 'Exception Confirmed', detail: 'Rule STALL-02 confirmed a sustained speed anomaly.', tone: 'warning' },
    { id: 't3', time: '10:28 AM', title: 'Incident Created', detail: 'INC-1001 created and assigned to Operations.', tone: 'default' },
    { id: 't4', time: '10:31 AM', title: 'Root Cause Investigated', detail: 'Initial carrier outreach initiated; response pending.', tone: 'default' },
    { id: 't5', time: '10:35 AM', title: 'Active Triage & Impact Analysis Initiated', detail: 'Cold-chain exposure and delivery buffer under review.', tone: 'success' },
  ],
  'INC-1002': [{ id: 't6', time: '10:18 AM', title: 'Incident Created', detail: 'Traffic intelligence feed reported a route blockage.', tone: 'warning' }],
  'INC-1003': [{ id: 't7', time: '10:12 AM', title: 'Incident Created', detail: 'Vehicle stall detected by fleet telemetry.', tone: 'default' }],
  'INC-1004': [{ id: 't8', time: '09:56 AM', title: 'Mitigation Started', detail: 'Relief reefer dispatched to protect cargo temperature.', tone: 'success' }],
  'INC-1005': [{ id: 't9', time: '09:41 AM', title: 'Approval Requested', detail: 'Reallocation request submitted to operations manager.', tone: 'warning' }],
};

export const createInitialDemoState = (): DemoState => ({
  events: initialEvents,
  incidents: initialIncidents,
  timelines: initialTimelines,
  rules: { 'STALL-02': true, 'TEMP-01': true, 'DWELL-04': true },
});
