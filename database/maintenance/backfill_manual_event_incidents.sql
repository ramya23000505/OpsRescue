-- Backfill only the known orphaned manual pairs when the events exist.
-- Non-destructive: every operation is guarded or uses INSERT IGNORE.
SET NAMES utf8mb4;
USE `opsrescue`;

INSERT IGNORE INTO `incidents`
(`incident_id`,`incident_type`,`root_cause`,`severity`,`propagation_model`,`status`,`cargo_value`,`liquidated_penalty`,`remaining_sla_buffer_minutes`,`created_at`,`origin_event_id`)
SELECT 'INC-C0AB', e.title, CONCAT('Backfilled from manual event ', e.event_id), e.severity, 'Active Causal Graph', 'Escalated', 0, 0, 90, UTC_TIMESTAMP(), e.event_id
FROM `operational_events` e WHERE e.event_id = 'EVT-C0AB' AND e.shipment_id = 'SHP-1201';

INSERT IGNORE INTO `incidents`
(`incident_id`,`incident_type`,`root_cause`,`severity`,`propagation_model`,`status`,`cargo_value`,`liquidated_penalty`,`remaining_sla_buffer_minutes`,`created_at`,`origin_event_id`)
SELECT 'INC-469B', e.title, CONCAT('Backfilled from manual event ', e.event_id), e.severity, 'Active Causal Graph', 'Escalated', 0, 0, 90, UTC_TIMESTAMP(), e.event_id
FROM `operational_events` e WHERE e.event_id = 'EVT-469B' AND e.shipment_id = 'SHP-1202';

UPDATE `operational_events` SET `status` = 'Escalated', `incident_id` = 'INC-C0AB' WHERE `event_id` = 'EVT-C0AB' AND `shipment_id` = 'SHP-1201' AND EXISTS (SELECT 1 FROM `incidents` i WHERE i.incident_id = 'INC-C0AB');
UPDATE `operational_events` SET `status` = 'Escalated', `incident_id` = 'INC-469B' WHERE `event_id` = 'EVT-469B' AND `shipment_id` = 'SHP-1202' AND EXISTS (SELECT 1 FROM `incidents` i WHERE i.incident_id = 'INC-469B');

INSERT IGNORE INTO `incident_timeline_events` (`incident_id`,`event_time`,`stage`,`title`,`description`,`severity_badge`,`source`)
SELECT 'INC-C0AB', UTC_TIMESTAMP(), 'Incident Triage', 'Escalated from Event EVT-C0AB', 'Backfilled manual event linkage.', e.severity, 'Event EVT-C0AB'
FROM `operational_events` e WHERE e.event_id = 'EVT-C0AB' AND e.shipment_id = 'SHP-1201';

INSERT IGNORE INTO `incident_timeline_events` (`incident_id`,`event_time`,`stage`,`title`,`description`,`severity_badge`,`source`)
SELECT 'INC-469B', UTC_TIMESTAMP(), 'Incident Triage', 'Escalated from Event EVT-469B', 'Backfilled manual event linkage.', e.severity, 'Event EVT-469B'
FROM `operational_events` e WHERE e.event_id = 'EVT-469B' AND e.shipment_id = 'SHP-1202';
