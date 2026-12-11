-- database/seeds/004_seed_events.sql
-- Description: Idempotent seed data for operational_events

SET NAMES utf8mb4;

INSERT IGNORE INTO `operational_events`
(`event_id`, `event_time`, `title`, `shipment_id`, `cargo`, `quantity`, `route`, `severity`, `status`, `origin`, `rule_code`, `incident_id`)
VALUES
('EVT-9401', '10:25 AM', 'Speed Drop on NH-48', 'SHP-1042', 'Vaccines (Cold-Chain)', '2,400 Vials', 'Chennai → Bengaluru NH-48 KM 142.4', 'P1 CRITICAL', 'Active Triage', 'IoT Fleet Sensor • NH-48 Corridor', 'STALL-02', 'INC-1001'),
('EVT-9398', '10:18 AM', 'Route Blockage Detected', 'SHP-1058', 'Electronics Components', '840 Units', 'Mumbai → Pune Expwy · KM 42 Ghat', 'P2 HIGH', 'Pending Triage', 'Traffic Intelligence Feed', 'BLOCK-03', 'INC-1002'),
('EVT-9394', '10:12 AM', 'Vehicle Stalled', 'SHP-1081', 'Consumer Goods', '320 Cartons', 'Delhi → Jaipur · NH-48 Plaza 03', 'P2 HIGH', 'Pending Triage', 'IoT Fleet Sensor', 'STALL-02', 'INC-1003'),
('EVT-9389', '09:56 AM', 'Temperature Excursion', 'SHP-1103', 'Biologics', '180 Packs', 'BLR → Coimbatore · NH-544 Bypass', 'P1 CRITICAL', 'Triaged', 'Reefer Temperature Sensor', 'TEMP-01', 'INC-1004'),
('EVT-9382', '09:41 AM', 'Supplier Handoff Delay', 'SHP-1092', 'Medical Supplies', '60 Cases', 'Vizag → Hyderabad Hub · NH-65', 'P2 HIGH', 'Pending Triage', 'Partner EDI Feed', 'DWELL-04', 'INC-1005'),
('EVT-9376', '09:28 AM', 'Unplanned Dwell Time', 'SHP-1074', 'Fresh Produce', '1,200 Crates', 'Nashik → Mumbai', 'P3 MEDIUM', 'Pending Triage', 'Geofence Telemetry', 'DWELL-04', NULL);
