-- database/seeds/006_seed_detection_rules.sql
-- Idempotent global logistics rule registry seed.
SET NAMES utf8mb4;

INSERT INTO `detection_rules`
(`rule_code`,`name`,`description`,`scope`,`threshold_label`,`keywords_csv`,`default_severity`,`is_active`)
VALUES
('TEMP-01','Temperature Excursion','Detects cold-chain and temperature-controlled cargo outside its approved envelope.','Cold-Chain & Pharma','> +4.5°C / < -18°C','reefer,cryogenic,excursion,thermal,cold-chain,cold chain,chiller,temperature,freezer,pharma,biologics,vaccine,insulated','P1 CRITICAL',1),
('STALL-02','Vehicle Stall / Speed Drop','Detects sustained low speed, immobilization, engine faults, and road-freight breakdowns.','Fleet & Corridor','< 15 km/h sustained','stall,stalled,immobilized,breakdown,speed drop,low speed,engine fault,vehicle stopped,truck,tractor,telematics','P1 CRITICAL',1),
('BLOCK-03','Route Blockage / Disruption','Detects corridor closures and multimodal disruption caused by weather, infrastructure, or industrial action.','Global Multimodal','Blockage or closure confirmed','typhoon,cyclone,flood,landslide,blockade,strike,canal,airspace,diversion,road closure,port closure,congestion,quake,storm','P2 HIGH',1),
('DWELL-04','Unplanned Dwell Time','Detects excessive dwell at ports, airports, terminals, hubs, depots, and border facilities.','Global Multimodal','> 90 mins dwell','dwell,waiting,queue,terminal hold,hub hold,port queue,airport queue,detention,demurrage,layover,geofence','P2 HIGH',1),
('GEO-05','Geofence / Route Deviation','Detects unexpected route deviation, geofence breach, door-open events, and unauthorized stops.','Fleet & Corridor','> 5 km route deviation','geofence,route deviation,off route,door open,tamper,unauthorized stop,location breach,tracking loss','P1 CRITICAL',1),
('HOS-06','Hours of Service Risk','Detects driver hours, rest, fatigue, and crew-compliance risks across road and rail operations.','Fleet & Corridor','Driver hours near limit','hours of service,hos,fatigue,driver rest,crew hours,break violation,driving limit,rail crew','P2 HIGH',1),
('DOC-07','Customs / Documentation Hold','Detects customs, trade-document, tariff, and cross-border clearance exceptions.','Cross-Border & Customs','Manifest or clearance exception','customs,clearance,port hold,tariff,manifest,airway bill,bill of lading,e-way,e way,eway,export,import,broker,detention,inspection,certificate,incoterm','P2 HIGH',1),
('FIRE-08','Facility Fire / Safety Event','Detects fires, smoke, hazardous-material incidents, and warehouse or terminal safety shutdowns.','Facility & Warehouse','Fire, smoke, or safety shutdown','fire,smoke,warehouse fire,safety shutdown,hazmat,hazardous material,evacuation,alarm,facility outage','P1 CRITICAL',1),
('POWER-09','Power / Utility Outage','Detects power, refrigeration, generator, and utility interruptions affecting facilities or cargo.','Facility & Warehouse','Utility outage confirmed','power outage,utility outage,generator failure,dg failure,refrigeration outage,blackout,cold room outage,grid failure,voltage','P1 CRITICAL',1)
AS new
ON DUPLICATE KEY UPDATE
  `name`=new.`name`, `description`=new.`description`, `scope`=new.`scope`,
  `threshold_label`=new.`threshold_label`, `keywords_csv`=new.`keywords_csv`,
  `default_severity`=new.`default_severity`;
