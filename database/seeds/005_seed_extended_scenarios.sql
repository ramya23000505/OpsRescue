-- database/seeds/005_seed_extended_scenarios.sql
USE opsrescue;
SET NAMES utf8mb4;

-- 1. INCIDENTS
INSERT IGNORE INTO `incidents`
(`incident_id`,`incident_type`,`root_cause`,`severity`,`propagation_model`,`status`,`cargo_value`,`liquidated_penalty`,`remaining_sla_buffer_minutes`)
VALUES
('INC-1006','Port Congestion / Customs Hold','Container yard saturation and vessel berth delay at Chennai Port Gate 4; imported ECU modules held in CFS queue','HIGH P2','Active Causal Graph','Investigating',6200000.00,420000.00,180),
('INC-1007','Route Blockage / Flooding','Cyclonic rainfall flooding on NH-16 near Gudur underpass; carriageway closed to heavy vehicles','CRITICAL P1','Active Causal Graph','Action Required',3800000.00,520000.00,65),
('INC-1008','Driver Compliance / Hours-of-Service Breach','Driver duty limit exceeded on Nagpur-Hyderabad NH-44; mandatory rest stop triggered by fleet policy','MEDIUM P3','Active Causal Graph','Pending Approval',1400000.00,180000.00,210),
('INC-1009','Cargo Tamper / Geofence Breach','Unscheduled door-open event and route deviation of 6.2 km on Gurugram-Lucknow corridor','CRITICAL P1','Active Causal Graph','Escalated',9800000.00,750000.00,45),
('INC-1010','Documentation / E-Way Bill Expiry','E-way bill validity lapsed during transit; checkpost detention at Vapi on Mumbai-Ahmedabad NH-48','HIGH P2','Active Causal Graph','Mitigating',2900000.00,260000.00,95),
('INC-1011','Warehouse Fire / Facility Outage','Electrical short-circuit fire in Bhiwandi Warehouse Block C; inventory staged for dispatch quarantined','CRITICAL P1','Active Causal Graph','Active Triage',12500000.00,1100000.00,30),
('INC-1012','Power Failure / Cold Storage Outage','Grid outage and DG set failure at Kochi cross-dock cold room; marine exports at 6.5°C','CRITICAL P1','Active Causal Graph','Mitigating',4100000.00,610000.00,28),
('INC-1013','Labour Strike / Transport Bandh','Statewide goods-transport strike halting truck movement at Hosur inter-state check point','HIGH P2','Active Causal Graph','Investigating',5300000.00,380000.00,240),
('INC-1014','Road Accident / Lane Closure','Multi-vehicle collision on Yamuna Expressway KM 98 blocking two lanes; vehicle held by police','HIGH P2','Active Causal Graph','Action Required',3300000.00,290000.00,110),
('INC-1015','Rail Handoff Delay / ICD Dwell','Rake arrival delayed 7h at Tughlakabad ICD; container destuffing slot lost','MEDIUM P3','Active Causal Graph','Pending Approval',7700000.00,340000.00,320);

-- 2. BLAST RADIUS
INSERT IGNORE INTO `impact_blast_radiuses` (`incident_id`,`root_incidents`,`shipments`,`purchase_orders`,`consignees`)
VALUES
('INC-1006',1,4,3,2),('INC-1007',1,3,3,3),('INC-1008',1,1,1,1),('INC-1009',1,1,2,2),('INC-1010',1,2,2,2),
('INC-1011',1,5,6,5),('INC-1012',1,2,3,3),('INC-1013',1,6,5,4),('INC-1014',1,1,1,1),('INC-1015',1,2,2,2);

-- 3. EXPOSURE DOSSIERS
INSERT IGNORE INTO `impact_exposure_dossiers`
(`incident_id`,`entity_id`,`entity_name`,`tier`,`risk_level`,`location`,`po_reference`,`value_at_risk`,`buffer_remaining_minutes`,`sla_penalty_rate`,`clinical_or_business_impact`,`assigned_carrier`,`cargo_details`)
VALUES
('INC-1006','CONS-ASHOK-HOSUR','Ashok Leyland Hosur Plant 2','Tier-1 Strategic Plant','HIGH RISK','SIPCOT Industrial Area, Hosur','PO-44101',3600000.00,180,'₹ 30,000 / hour','Engine control unit shortage may idle the BS-VI chassis line after the next shift change.','SeaLink Haulage (TN-04-CH-2210)','Imported ECU Modules'),
('INC-1006','CONS-TVS-HOSUR','TVS Motor Company Hosur','Tier-2 Strategic Consignee','MEDIUM','Hosur Industrial Complex','PO-44109',2600000.00,260,'₹ 18,000 / hour','Sensor harness buffer covers about 4h 20m; low immediate line-stop risk.','SeaLink Haulage (TN-04-CH-2210)','Wiring Harness and Sensors'),
('INC-1007','CONS-RAMESH-VJA','Ramesh Hospitals Vijayawada','Tier-1 Strategic Consignee','CRITICAL','Benz Circle, Vijayawada','PO-33201',2100000.00,65,'₹ 40,000 / hour','Dialysis consumables stock covers under 3 shifts; flood diversion adds 4h.','AndhraFreight (AP-39-TV-540)','Dialysis Consumables and IV Fluids'),
('INC-1007','CONS-RELIANCE-VJA','Reliance Retail DC Vijayawada','Tier-2 Commercial Account','HIGH RISK','Gannavaram Logistics Park','PO-33210',1700000.00,120,'₹ 15,000 / hour','Festive-season replenishment delay for 40 stores.','AndhraFreight (AP-39-TV-540)','FMCG Assorted Cartons'),
('INC-1008','CONS-MEDPLUS-HYD','MedPlus Central Warehouse','Tier-2 Consignee','MEDIUM','Medchal, Hyderabad','PO-22101',1400000.00,210,'₹ 9,000 / hour','Mandatory driver rest delays delivery; relief driver can be sourced from Adilabad.','Vindhya Roadways (MH-31-DT-775)','OTC Pharma Cartons'),
('INC-1009','CONS-IMAGINE-LKO','Imagine Premium Reseller Lucknow','Tier-1 High-Value Account','CRITICAL','Hazratganj, Lucknow','PO-11301',6200000.00,45,'₹ 75,000 / hour','Possible theft of premium laptops; seal integrity must be verified before acceptance.','SafeHaul Secure (HR-26-SH-318)','Premium Laptops (Serialized)'),
('INC-1009','CONS-CROMA-LKO','Croma Lucknow Hub','Tier-2 Commercial Account','HIGH RISK','Gomti Nagar, Lucknow','PO-11308',3600000.00,70,'₹ 40,000 / hour','Shared load; reinspection required before release.','SafeHaul Secure (HR-26-SH-318)','Tablets and Smartwatches'),
('INC-1010','CONS-ZYDUS-AMD','Zydus Lifesciences Ahmedabad','Tier-1 Strategic Consignee','HIGH RISK','Changodar Industrial Estate','PO-99501',1800000.00,95,'₹ 22,000 / hour','Formulation batch release requires excipient delivery by 6 PM.','GujaratCargo (GJ-05-BX-4410)','Pharma Excipients'),
('INC-1011','CONS-AMAZON-BWD','Amazon Fulfilment Bhiwandi FC','Tier-1 Strategic Account','CRITICAL','Bhiwandi, Thane','PO-55601',6800000.00,30,'₹ 90,000 / hour','Outbound dispatch loading halted; 1.2 lakh parcels to be re-sorted.','InhouseOps (MH-04-WH-0C)','Mixed E-commerce Inventory'),
('INC-1011','CONS-BIGBASKET-MUM','BigBasket Mumbai Dark Store Cluster','Tier-2 Commercial Account','HIGH RISK','Andheri East, Mumbai','PO-55612',2900000.00,80,'₹ 35,000 / hour','Ambient staples replenishment cancelled for the evening slot.','InhouseOps (MH-04-WH-0C)','Packaged Staples'),
('INC-1012','CONS-KERALA-EXPORT','Kochi Seafood Export House','Tier-1 Export Consignee','CRITICAL','Willingdon Island, Kochi','PO-77701',2800000.00,28,'₹ 55,000 / hour','Frozen shrimp above -12°C; export container cut-off at 9 PM.','CoolChain Kerala (KL-07-CC-902)','Frozen Shrimp (-18°C)'),
('INC-1013','CONS-BOSCH-BLR','Bosch Bidadi Plant','Tier-1 Strategic Plant','HIGH RISK','Bidadi Industrial Area, Bengaluru','PO-88601',3100000.00,240,'₹ 28,000 / hour','Inbound components held at Hosur by the strike; safety stock covers about 4h.','TamilFleet (TN-70-HS-612)','Precision Fuel Injectors'),
('INC-1014','CONS-APOLLO-NOIDA','Apollo Pharmacy Noida Hub','Tier-2 Consignee','HIGH RISK','Sector 63, Noida','PO-12201',3300000.00,110,'₹ 25,000 / hour','Chronic-medication replenishment delayed; accident clearance ETA 90 minutes.','DelhiExpress (UP-16-DX-120)','Chronic Therapy Medicines'),
('INC-1015','CONS-MARUTI-GGN','Maruti Suzuki Manesar Plant','Tier-1 Strategic Plant','MEDIUM','Manesar, Gurugram','PO-31501',4900000.00,320,'₹ 20,000 / hour','Imported die inserts delayed; tooling schedule has 5h 20m slack.','RailLink ICD (DL-01-RK-77)','Imported Tooling Die Inserts');

-- 4. GRAPH NODES
INSERT IGNORE INTO `impact_graph_nodes` (`incident_id`,`node_id`,`label`,`tier_level`,`node_type`,`status`,`subtitle`,`attributes_json`)
VALUES
('INC-1006','INC-1006','INC-1006',0,'IncidentOrigin','HIGH DELAY','Chennai Port Gate 4 congestion','{"Location":"Chennai Port Gate 4","Severity":"High P2"}'),
('INC-1006','SHP-1106','SHP-1106 (ECU Modules)',1,'DirectDisruption','Held in CFS (+5h)','Container MSKU-884102','{"Container":"MSKU-884102","Carrier":"TN-04-CH-2210"}'),
('INC-1006','FAC-CHN-CFS','Chennai CFS Yard',1,'Facility','Queue: 46 containers','Gate-in wait 5h 10m','{"FacilityType":"Container Freight Station"}'),
('INC-1006','PO-44101','PO-44101 (Ashok Leyland)',2,'DownstreamPO','Buffer: 3h left','Value: ₹ 36.0 Lakhs','{"RemainingBuffer":"180 mins"}'),
('INC-1006','PO-44109','PO-44109 (TVS Motor)',2,'DownstreamPO','Buffer: 4h 20m left','Value: ₹ 26.0 Lakhs','{"Penalty":"₹ 18,000 / hr"}'),
('INC-1006','CONS-ASHOK-HOSUR','Ashok Leyland Hosur',3,'EndConsignee','Line Idle Risk','Tier 1 · Strategic Plant','{"Campus":"SIPCOT Hosur","PenaltyRate":"₹ 30,000 / hr"}'),
('INC-1006','CONS-TVS-HOSUR','TVS Motor Hosur',3,'EndConsignee','Low Stockout Hazard','Tier 2 · Strategic Consignee','{"Campus":"Hosur Industrial Complex"}'),
('INC-1007','INC-1007','INC-1007',0,'IncidentOrigin','CRITICAL BLOCKAGE','NH-16 Gudur underpass flooding','{"Location":"NH-16 Gudur","Severity":"Critical P1"}'),
('INC-1007','SHP-1107','SHP-1107 (Dialysis Supplies)',1,'DirectDisruption','Route Closed (+4h)','Medical consumables','{"Carrier":"AP-39-TV-540"}'),
('INC-1007','FAC-NELLORE-ALT','Nellore-Kavali Alternate Route',1,'Facility','Alternate Corridor Open','Single-lane SH-37 detour','{"FacilityType":"Alternate Route"}'),
('INC-1007','PO-33201','PO-33201 (Ramesh Hospitals)',2,'DownstreamPO','Breach in 65 mins','Value: ₹ 21.0 Lakhs','{"RemainingBuffer":"65 mins"}'),
('INC-1007','PO-33210','PO-33210 (Reliance Retail)',2,'DownstreamPO','Buffer: 2h left','Value: ₹ 17.0 Lakhs','{"Penalty":"₹ 15,000 / hr"}'),
('INC-1007','CONS-RAMESH-VJA','Ramesh Hospitals Vijayawada',3,'EndConsignee','Dialysis Stock Risk','Tier 1 · Strategic Consignee','{"PenaltyRate":"₹ 40,000 / hr"}'),
('INC-1007','CONS-RELIANCE-VJA','Reliance Retail DC',3,'EndConsignee','Replenishment Delay','Tier 2 · Commercial Account','{"Campus":"Gannavaram Logistics Park"}');

-- 5. GRAPH EDGES
INSERT IGNORE INTO `impact_graph_edges` (`incident_id`,`from_node`,`to_node`,`relationship`,`label`,`severity`)
VALUES
('INC-1006','INC-1006','SHP-1106','Triggers','GATE CONGESTION','High'),
('INC-1006','INC-1006','FAC-CHN-CFS','Feeds','YARD SATURATION','Warning'),
('INC-1006','SHP-1106','PO-44101','Carries','ECU SUPPLY','High'),
('INC-1006','SHP-1106','PO-44109','Carries','HARNESS COUPLED','Warning'),
('INC-1006','PO-44101','CONS-ASHOK-HOSUR','DeliversTo','CHASSIS LINE','High'),
('INC-1006','PO-44109','CONS-TVS-HOSUR','DeliversTo','TIER 2','Warning'),
('INC-1007','INC-1007','SHP-1107','Triggers','FLOOD CLOSURE','Critical'),
('INC-1007','INC-1007','FAC-NELLORE-ALT','ReroutesTo','SH-37 DETOUR','High'),
('INC-1007','SHP-1107','PO-33201','Carries','BUFFER 65m','Critical'),
('INC-1007','SHP-1107','PO-33210','Carries','FESTIVE STOCK','High'),
('INC-1007','PO-33201','CONS-RAMESH-VJA','DeliversTo','DIALYSIS UNIT','Critical'),
('INC-1007','PO-33210','CONS-RELIANCE-VJA','DeliversTo','DC REPLENISH','High');

-- 6. SIMULATIONS
INSERT IGNORE INTO `incident_simulations`
(`incident_id`,`shipment_id`,`recommended_strategy_id`,`recommendation_summary`,`key_tradeoff_finding`,`why_recommended`,`why_rejected_alternatives`)
VALUES
('INC-1006','SHP-1106','STRAT-01','Priority gate slot with Customs pre-clearance moves the container through CFS in 90 minutes.','Strategy 1 costs ₹ 18,000 and avoids ₹ 4.2 Lakh line-idle penalties.','Fastest release with no cargo handling.','Standard queue breaches the Hosur shift change.'),
('INC-1007','SHP-1107','STRAT-01','Detour via Nellore-Kavali SH-37 preserves dialysis supply continuity.','Strategy 1 costs ₹ 22,000 and avoids ₹ 5.2 Lakh in penalties and patient-care risk.','Open corridor with a verified 3h 05m ETA.','Waiting for flood recession risks a 6h+ closure.'),
('INC-1008','SHP-1108','STRAT-01','Relief driver swap at Adilabad keeps the delivery within SLA.','Strategy 1 costs ₹ 6,500 versus ₹ 1.8 Lakh penalty exposure.','Maintains compliance with duty-hour rules.','Continuing with the same driver violates policy.'),
('INC-1009','SHP-1109','STRAT-01','Armed escort interception and seal audit at Kanpur Bypass verifies cargo integrity.','Strategy 1 costs ₹ 48,000 and protects ₹ 98 Lakh cargo.','Highest cargo security with insurance-grade evidence.','Continuing without verification invalidates insurance cover.'),
('INC-1010','SHP-1110','STRAT-01','Online e-way bill extension plus checkpost clearance letter resolves the detention.','Strategy 1 costs ₹ 4,000 and avoids a ₹ 2.6 Lakh penalty.','Statutory remedy with no re-routing.','Reloading onto a new vehicle costs more.'),
('INC-1011','SHP-1111','STRAT-01','Divert dispatch to the Bhiwandi Block A staging dock and the Taloja overflow warehouse.','Strategy 1 costs ₹ 85,000 and avoids ₹ 11 Lakh in penalties.','Restores outbound flow in 55 minutes.','Waiting for fire clearance risks a 6h+ shutdown.'),
('INC-1012','SHP-1112','STRAT-01','Move pallets to the Cochin Port reefer yard with mobile genset backup.','Strategy 1 costs ₹ 32,000 and protects ₹ 28 Lakh export cargo.','Keeps product at or below -15°C.','Waiting for DG repair breaches the export cut-off.'),
('INC-1013','SHP-1113','STRAT-01','Escorted convoy with a strike-exempt carrier permit clears the check point.','Strategy 1 costs ₹ 26,000 and avoids a ₹ 3.8 Lakh penalty.','Maintains plant supply with low risk.','Idling at the border has an uncertain duration.'),
('INC-1014','SHP-1114','STRAT-01','Exit at Mathura and take NH-19 to bypass the accident closure.','Strategy 1 costs ₹ 7,000 and avoids a ₹ 2.9 Lakh penalty.','Shortest path to the consignee.','Waiting for clearance has an unknown ETA.'),
('INC-1015','SHP-1115','STRAT-01','Request a priority destuffing slot at ICD and use road haul for the final leg.','Strategy 1 costs ₹ 15,000 and avoids a ₹ 3.4 Lakh penalty.','Recovers the tooling schedule slack.','Waiting for the next slot loses a full day.');

-- 7. SIMULATION STRATEGIES
INSERT IGNORE INTO `simulation_strategies`
(`incident_id`,`strategy_id`,`strategy_number`,`title`,`category_tag`,`description`,`is_recommended`,`recommendation_badge`,`predicted_delivery_time`,`delivery_margin`,`estimated_outlay`,`outlay_breakdown`,`expected_sla_outcome`,`sla_success_probability`,`liquidated_damages_impact`,`is_damages_avoided`,`operational_protocol`,`identified_constraints`,`operational_governance`,`required_approval_tier`,`governance_alert`)
VALUES
('INC-1006','STRAT-01',1,'Priority Gate Slot + Pre-Clearance','Optimized','Book expedited gate-out with pre-filed bill of entry.',TRUE,'RECOMMENDED STRATEGY','04:10 PM IST','-35m Margin',18000.00,'Priority Fee',  '100% On-Time Preserved',91.00,420000.00,TRUE,'Submit pre-cleared documents to the Customs desk and book slot GO-4.',NULL,'Within Tier 1 authority.','Tier 1',NULL),
('INC-1006','STRAT-02',2,'Standard Queue Processing','Continuation','Wait in CFS queue.',FALSE,NULL,'07:30 PM IST','+3h Breach',0.00,'Zero Outlay','Line Idle Penalty',32.00,420000.00,FALSE,'Truck remains in queue.','Misses shift change at Hosur.',NULL,'Tier 1',NULL),
('INC-1007','STRAT-01',1,'SH-37 Detour via Nellore-Kavali','Optimized','Use state highway detour with escort pilot.',TRUE,'RECOMMENDED STRATEGY','02:20 PM IST','-30m Margin',22000.00,'Toll + Escort','100% On-Time Preserved',90.00,520000.00,TRUE,'Divert at Naidupeta toward Kavali and SH-37.',NULL,'Tier 1 dispatch authority.','Tier 1',NULL),
('INC-1007','STRAT-02',2,'Wait for Flood Recession','Continuation','Hold vehicle at safe parking.',FALSE,NULL,'08:00 PM IST','+5h Breach',0.00,'Zero Outlay','Stockout at Hospital',22.00,520000.00,FALSE,'Driver holds at Naidupeta parking.','Closure may extend beyond 6h.',NULL,'Tier 1','Patient-care continuity risk.'),
('INC-1008','STRAT-01',1,'Relief Driver Swap at Adilabad','Optimized','Dispatch relief driver and swap in 40 minutes.',TRUE,'RECOMMENDED STRATEGY','05:05 PM IST','-25m Margin',6500.00,'Relief Driver + Fuel','SLA Preserved',93.00,180000.00,TRUE,'Driver handover with vehicle log update.',NULL,'Tier 1 auto-approved.','Tier 1',NULL),
('INC-1008','STRAT-02',2,'Continue with Same Driver','Continuation','Proceed ignoring HoS limits.',FALSE,NULL,'04:15 PM IST','-1h Margin',0.00,'Zero Outlay','Compliance Violation',70.00,180000.00,TRUE,'Driver continues.','Violates Motor Transport Workers Act and fleet policy.',NULL,'Tier 3','Regulatory and safety risk.'),
('INC-1009','STRAT-01',1,'Escort Interception + Seal Audit','Security','Intercept at Kanpur Bypass with armed escort.',TRUE,'RECOMMENDED STRATEGY','07:10 PM IST','-20m Margin',48000.00,'Escort + Audit','Cargo Integrity Verified',88.00,750000.00,TRUE,'Verify seals, scan serials, then proceed under escort.',NULL,'Requires Security Head approval.','Tier 2',NULL),
('INC-1009','STRAT-02',2,'Continue Without Verification','Continuation','Allow vehicle to proceed.',FALSE,NULL,'06:50 PM IST','-40m Margin',0.00,'Zero Outlay','Insurance Exposure',45.00,750000.00,FALSE,'No intervention.','Invalidates theft cover.',NULL,'Tier 1','Insurance non-compliance.'),
('INC-1010','STRAT-01',1,'E-Way Bill Extension + Clearance Letter','Optimized','Extend validity online and release at Vapi.',TRUE,'RECOMMENDED STRATEGY','05:40 PM IST','-20m Margin',4000.00,'Penalty Fee + Filing','100% On-Time Preserved',94.00,260000.00,TRUE,'Generate Part-B update and clear with the officer.',NULL,'Tier 1 compliance desk.','Tier 1',NULL),
('INC-1010','STRAT-02',2,'Reload to New Vehicle','Reroute','Transfer cargo to a fresh vehicle with a new e-way bill.',FALSE,NULL,'06:30 PM IST','+30m Breach',19000.00,'Vehicle + Handling','Late Delivery',55.00,260000.00,FALSE,'Cross-load at Vapi yard.','Penalty plus delays.',NULL,'Tier 1',NULL),
('INC-1011','STRAT-01',1,'Block A Staging + Taloja Overflow','Optimized','Shift dispatch to alternate warehouse.',TRUE,'RECOMMENDED STRATEGY','08:15 PM IST','-30m Margin',85000.00,'Labour + Transfers','SLA Preserved',89.00,1100000.00,TRUE,'Activate contingency site and re-sort high-priority parcels.',NULL,'Requires Regional Ops Head sign-off.','Tier 3','Exceeds Tier 2 threshold.'),
('INC-1011','STRAT-02',2,'Await Fire Clearance','Continuation','Wait for authority inspection.',FALSE,NULL,'02:00 AM IST','+6h Breach',0.00,'Zero Outlay','Mass SLA Breach',12.00,1100000.00,FALSE,'Operations paused.','Unknown reopening time.',NULL,'Tier 1',NULL),
('INC-1012','STRAT-01',1,'Port Reefer Yard Transfer + Genset','Optimized','Move pallets to port reefer yard.',TRUE,'RECOMMENDED STRATEGY','06:45 PM IST','-45m Margin',32000.00,'Reefer Lease + Genset','100% On-Time Preserved',92.00,610000.00,TRUE,'Transfer within 35 minutes using insulated pallets.',NULL,'Tier 2 manager approval.','Tier 2',NULL),
('INC-1012','STRAT-02',2,'Wait for DG Repair','Continuation','Wait for electrician.',FALSE,NULL,'09:30 PM IST','+30m Breach',3000.00,'Repair Call-out','Thermal Degradation',30.00,610000.00,FALSE,'Doors closed to retain cold.','Product exceeds -12°C in 40 min.',NULL,'Tier 1','Export quality risk.'),
('INC-1013','STRAT-01',1,'Escorted Convoy with Exempt Permit','Optimized','Use strike-exempt permit and convoy.',TRUE,'RECOMMENDED STRATEGY','04:50 PM IST','-55m Margin',26000.00,'Escort + Permit','SLA Preserved',86.00,380000.00,TRUE,'Join convoy at 11 AM from Hosur.',NULL,'Tier 2 approval.','Tier 2',NULL),
('INC-1013','STRAT-02',2,'Idle at Check Point','Continuation','Wait until the strike is called off.',FALSE,NULL,'11:00 PM IST','+6h Breach',0.00,'Zero Outlay','Plant Stoppage',20.00,380000.00,FALSE,'Truck waits.','Strike duration unknown.',NULL,'Tier 1',NULL),
('INC-1014','STRAT-01',1,'Mathura NH-19 Bypass','Optimized','Exit expressway at Mathura.',TRUE,'RECOMMENDED STRATEGY','03:35 PM IST','-30m Margin',7000.00,'Fuel + Toll','100% On-Time Preserved',90.00,290000.00,TRUE,'Divert at Mathura exit.',NULL,'Tier 1.','Tier 1',NULL),
('INC-1014','STRAT-02',2,'Wait for Lane Clearance','Continuation','Wait in queue.',FALSE,NULL,'05:10 PM IST','+1h Breach',0.00,'Zero Outlay','Delivery Breach',40.00,290000.00,FALSE,'Vehicle idles.','Police hold may extend.',NULL,'Tier 1',NULL),
('INC-1015','STRAT-01',1,'Priority Destuffing + Road Haul','Optimized','Secure priority destuffing slot.',TRUE,'RECOMMENDED STRATEGY','09:00 PM IST','-2h Margin',15000.00,'Slot Fee + Haulage','SLA Preserved',92.00,340000.00,TRUE,'Coordinate with ICD terminal and dispatch truck on arrival.',NULL,'Tier 1.','Tier 1',NULL),
('INC-1015','STRAT-02',2,'Next Standard Slot','Continuation','Wait for next scheduled slot.',FALSE,NULL,'11:00 AM IST (+1d)','+14h Breach',0.00,'Zero Outlay','Tooling Delay',35.00,340000.00,FALSE,'Container waits.','Loses a full production day.',NULL,'Tier 1',NULL);

-- 8. SLA RISK ASSESSMENTS
INSERT IGNORE INTO `sla_risk_assessments`
(`incident_id`,`shipment_id`,`route`,`severity`,`breach_probability`,`risk_tier`,`risk_baseline_delta`,`time_to_sla_breach_minutes`,`hard_breach_threshold_time`,`projected_delay`,`committed_sla_window`,`financial_exposure`,`financial_exposure_type`,`remaining_buffer_badge`)
VALUES
('INC-1006','SHP-1106','Chennai Port → Hosur · NH-48','HIGH P2',61.00,'High Risk','+12.0% vs baseline',180,'05:00 PM IST','+3h 10m','05:00 PM IST',420000.00,'Auto-line idle penalty','Remaining Buffer: 3h'),
('INC-1007','SHP-1107','Chennai → Vijayawada · NH-16','CRITICAL P1',87.00,'Critical Risk','+24.5% vs baseline',65,'02:00 PM IST','+4h 00m','02:00 PM IST',520000.00,'Dialysis supply breach penalty','Remaining Buffer: 1h 5m'),
('INC-1008','SHP-1108','Nagpur → Hyderabad · NH-44','MEDIUM P3',38.00,'Moderate Risk','+5.0% vs baseline',210,'05:30 PM IST','+50m','05:30 PM IST',180000.00,'Retail warehouse SLA penalty','Remaining Buffer: 3h 30m'),
('INC-1009','SHP-1109','Gurugram → Lucknow · Yamuna Expwy','CRITICAL P1',79.00,'Critical Risk','+20.0% vs baseline',45,'07:30 PM IST','+1h 30m','07:30 PM IST',750000.00,'High-value cargo integrity penalty','Remaining Buffer: 45 min'),
('INC-1010','SHP-1110','Mumbai → Ahmedabad · NH-48 Vapi','HIGH P2',66.00,'High Risk','+11.0% vs baseline',95,'06:00 PM IST','+1h 10m','06:00 PM IST',260000.00,'Pharma batch release penalty','Remaining Buffer: 1h 35m'),
('INC-1011','SHP-1111','Bhiwandi FC → Mumbai Dark Stores','CRITICAL P1',92.00,'Critical Risk','+30.0% vs baseline',30,'09:00 PM IST','+6h 00m','09:00 PM IST',1100000.00,'E-commerce dispatch breach','Remaining Buffer: 30 min'),
('INC-1012','SHP-1112','Kochi Cross-Dock → Cochin Port','CRITICAL P1',90.00,'Critical Risk','+26.0% vs baseline',28,'09:00 PM IST','+1h 05m','09:00 PM IST',610000.00,'Export cold-chain breach penalty','Remaining Buffer: 28 min'),
('INC-1013','SHP-1113','Hosur → Bengaluru Bidadi','HIGH P2',58.00,'Moderate Risk','+9.0% vs baseline',240,'05:00 PM IST','+3h','05:00 PM IST',380000.00,'Plant line-stoppage penalty','Remaining Buffer: 4h'),
('INC-1014','SHP-1114','Agra → Noida · Yamuna Expwy','HIGH P2',63.00,'High Risk','+13.0% vs baseline',110,'04:05 PM IST','+1h 20m','04:05 PM IST',290000.00,'Pharmacy replenishment penalty','Remaining Buffer: 1h 50m'),
('INC-1015','SHP-1115','Tughlakabad ICD → Manesar','MEDIUM P3',34.00,'Moderate Risk','+4.0% vs baseline',320,'10:00 PM IST','+7h 00m','10:00 PM IST',340000.00,'Tooling schedule penalty','Remaining Buffer: 5h 20m');

-- 9. SLA TREND POINTS (INC-1006, INC-1007)
INSERT IGNORE INTO `sla_trend_points` (`incident_id`,`sort_order`,`time_label`,`normal_transit_probability`,`breach_curve_probability`,`is_current_point`,`is_hard_breach_threshold`)
VALUES
('INC-1006',1,'09:00',5.00,5.00,FALSE,FALSE),('INC-1006',2,'10:30',6.00,18.00,FALSE,FALSE),('INC-1006',3,'12:00 (NOW)',7.50,61.00,TRUE,FALSE),
('INC-1006',4,'13:30',8.50,82.00,FALSE,FALSE),('INC-1006',5,'15:00',9.00,95.00,FALSE,FALSE),('INC-1006',6,'17:00',10.00,100.00,FALSE,TRUE),
('INC-1007',1,'08:00',4.00,4.00,FALSE,FALSE),('INC-1007',2,'09:30',5.00,22.00,FALSE,FALSE),('INC-1007',3,'10:30',6.50,55.00,FALSE,FALSE),
('INC-1007',4,'11:00 (NOW)',7.00,87.00,TRUE,FALSE),('INC-1007',5,'12:30',9.00,96.00,FALSE,FALSE),('INC-1007',6,'14:00',10.00,100.00,FALSE,TRUE);

-- 10. CONTRIBUTING FACTORS
INSERT IGNORE INTO `sla_contributing_factors` (`incident_id`,`sort_order`,`factor_name`,`severity_badge`,`contribution_percentage`,`description`,`key_metrics_json`)
VALUES
('INC-1006',1,'Port Gate Congestion','High · 55% Contributor',55,'Berth delay causing 46-container yard queue.','{"Queue":"46 containers","Wait":"5h 10m","Delay Impact":"+3h delay"}'),
('INC-1006',2,'Customs Examination Hold','Medium · 30% Contributor',30,'Random examination flag on bill of entry.','{"Hold Type":"RMS Exam","Delay Impact":"+1h 40m"}'),
('INC-1006',3,'Shift-Change Deadline','Medium · 15% Contributor',15,'Plant receiving window closes at 5 PM.','{"Cut-off":"05:00 PM","Delay Impact":"+50m deficit"}'),
('INC-1007',1,'Flooded Underpass Closure','Critical · 65% Contributor',65,'Heavy vehicles barred on NH-16 Gudur section.','{"Water Depth":"1.2 m","Closure":"Heavy vehicles","Delay Impact":"+2h 40m"}'),
('INC-1007',2,'Detour Single-Lane Slowdown','High · 22% Contributor',22,'SH-37 single-lane sections cap speed.','{"Avg Speed":"24 km/h","Delay Impact":"+55m"}'),
('INC-1007',3,'Hospital Stock Buffer','High · 13% Contributor',13,'Dialysis consumables cover only 3 shifts.','{"Buffer":"65 mins","Delay Impact":"+25m deficit"}'),
('INC-1011',1,'Facility Evacuation','Critical · 60% Contributor',60,'Fire services restricted access to Block C.','{"Blocked Area":"Block C","Evacuated Staff":"312","Delay Impact":"+3h 30m"}'),
('INC-1011',2,'Inventory Quarantine','High · 28% Contributor',28,'Smoke-exposed stock held for inspection.','{"Units Held":"1.2 lakh parcels","Delay Impact":"+1h 40m"}'),
('INC-1011',3,'Carrier Reallocation','Medium · 12% Contributor',12,'Trucks waiting at docks need re-slotting.','{"Trucks Idle":"18","Delay Impact":"+40m"}'),
('INC-1012',1,'Grid Outage + DG Failure','Critical · 64% Contributor',64,'No backup power in cold room.','{"Room Temp":"-12.5°C","Threshold":"-12°C","Delay Impact":"+40m"}'),
('INC-1012',2,'Port Cut-Off Pressure','High · 24% Contributor',24,'Container gate-in closes at 9 PM.','{"Cut-off":"09:00 PM","Delay Impact":"+18m"}'),
('INC-1012',3,'Transfer Equipment Wait','Medium · 12% Contributor',12,'Insulated pallet covers delayed.','{"Wait":"15 min","Delay Impact":"+10m"}');

-- 11. SHIPMENT CONTEXTS
INSERT IGNORE INTO `sla_shipment_contexts` (`incident_id`,`consignee`,`master_sla`,`criticality`,`temperature_status`,`assigned_vehicle`)
VALUES
('INC-1006','Ashok Leyland Hosur Plant 2','JIT Automotive Supply SLA','Production Critical Electronics','Ambient Normal','TN-04-CH-2210 (Container Trailer)'),
('INC-1007','Ramesh Hospitals Vijayawada','Tier 1 Hospital Supply SLA','Critical Dialysis Supplies','Ambient Normal','AP-39-TV-540 (Closed Body Truck)'),
('INC-1008','MedPlus Central Warehouse','Tier 2 Pharma Distribution SLA','Medium-priority Pharma OTC','Ambient Normal','MH-31-DT-775 (Cargo Truck)'),
('INC-1009','Imagine Premium Reseller Lucknow','High-Value Electronics SLA','Serialized High-Value Cargo','Ambient Normal','HR-26-SH-318 (Armoured Van)'),
('INC-1010','Zydus Lifesciences Ahmedabad','Pharma Bulk Synthesis SLA','Pharma Excipients','Safe Ambient (15°C-25°C)','GJ-05-BX-4410 (Container Truck)'),
('INC-1011','Amazon Fulfilment Bhiwandi FC','E-commerce Outbound SLA','Time-critical Parcels','Ambient Normal','MH-04-WH-0C (Facility)'),
('INC-1012','Kochi Seafood Export House','Frozen Export SLA','Perishable Seafood Export','Excursion Alert (-12.5°C)','KL-07-CC-902 (Reefer Container)'),
('INC-1013','Bosch Bidadi Plant','JIT Manufacturing SLA','Precision Components','Ambient Normal','TN-70-HS-612 (Cargo Truck)'),
('INC-1014','Apollo Pharmacy Noida Hub','Tier 2 Pharmacy SLA','Chronic Medicines','Safe (+5.2°C)','UP-16-DX-120 (Reefer Van)'),
('INC-1015','Maruti Suzuki Manesar Plant','Tooling Supply SLA','Imported Tooling','Ambient Normal','DL-01-RK-77 (Container Trailer)');

-- 12. OPERATIONAL EVENTS
INSERT IGNORE INTO `operational_events`
(`event_id`,`event_time`,`title`,`shipment_id`,`cargo`,`quantity`,`route`,`severity`,`status`,`origin`,`rule_code`,`incident_id`)
VALUES
('EVT-9403','11:55 AM','Port Gate Congestion','SHP-1106','ECU Modules','1 Container','Chennai Port → Hosur · NH-48','P2 HIGH','Investigating','Port Community System','DWELL-04','INC-1006'),
('EVT-9404','11:40 AM','Flooded Road Closure','SHP-1107','Dialysis Supplies','420 Cartons','Chennai → Vijayawada · NH-16','P1 CRITICAL','Action Required','Traffic Intelligence Feed','BLOCK-03','INC-1007'),
('EVT-9405','11:30 AM','Driver Duty Limit Exceeded','SHP-1108','OTC Pharma','260 Cartons','Nagpur → Hyderabad · NH-44','P3 MEDIUM','Pending Triage','Driver Telematics','HOS-06','INC-1008'),
('EVT-9406','11:22 AM','Door-Open Geofence Breach','SHP-1109','Premium Laptops','180 Units','Gurugram → Lucknow','P1 CRITICAL','Escalated','Seal and Geofence Sensor','GEO-05','INC-1009'),
('EVT-9407','11:15 AM','E-Way Bill Expired','SHP-1110','Pharma Excipients','90 Drums','Mumbai → Ahmedabad · NH-48','P2 HIGH','Mitigating','GST EDI Feed','DOC-07','INC-1010'),
('EVT-9408','11:05 AM','Warehouse Fire Alarm','SHP-1111','Mixed Parcels','1,20,000 Parcels','Bhiwandi FC','P1 CRITICAL','Active Triage','Facility Fire Panel','FIRE-08','INC-1011'),
('EVT-9409','10:58 AM','Cold Room Power Failure','SHP-1112','Frozen Shrimp','600 Cartons','Kochi Cross-Dock','P1 CRITICAL','Mitigating','Cold Room Sensor','POWER-09','INC-1012'),
('EVT-9410','10:45 AM','Transport Strike Detected','SHP-1113','Fuel Injectors','1,500 Units','Hosur → Bengaluru','P2 HIGH','Investigating','Traffic Intelligence Feed','BLOCK-03','INC-1013'),
('EVT-9411','10:35 AM','Vehicle Held After Accident','SHP-1114','Chronic Medicines','350 Cartons','Agra → Noida · Yamuna Expwy','P2 HIGH','Action Required','IoT Fleet Sensor','STALL-02','INC-1014'),
('EVT-9412','10:20 AM','Rail Rake Arrival Delay','SHP-1115','Tooling Die Inserts','2 Containers','Tughlakabad ICD → Manesar','P3 MEDIUM','Pending Approval','Rail Tracking Feed','DWELL-04','INC-1015');

-- 13. TIMELINE EVENTS
INSERT IGNORE INTO `incident_timeline_events` (`incident_id`,`event_time`,`stage`,`title`,`description`,`severity_badge`,`source`)
VALUES
('INC-1006','2026-12-10 11:55:00','Event Ingestion','Port Gate Congestion Detected','Port community system shows a 46-container queue at Gate 4.','HIGH P2','Port Community System'),
('INC-1006','2026-12-10 12:02:00','SLA Risk Assessment','Breach Probability 61%','Remaining buffer 3h; exposure ₹ 4.2 Lakh.','HIGH P2','SLA Risk Engine'),
('INC-1007','2026-12-10 11:40:00','Event Ingestion','NH-16 Flooding Alert','Highway authority reported Gudur underpass closure.','CRITICAL P1','Govt Transit Feed'),
('INC-1007','2026-12-10 11:48:00','Impact Propagation','Blast Radius 3 Consignees','Hospital and retail DC identified at risk.','CRITICAL P1','Impact Engine'),
('INC-1007','2026-12-10 11:55:00','Recovery Simulation','2 Recovery Paths Simulated','SH-37 detour recommended with 90% SLA probability.','OPTIMAL','Simulator Engine'),
('INC-1009','2026-12-10 11:22:00','Event Ingestion','Door-Open Event at Unscheduled Stop','Seal sensor tripped 6.2 km off planned route.','CRITICAL P1','Seal and Geofence Sensor'),
('INC-1009','2026-12-10 11:26:00','Exception Detection','Security Escalation','Case escalated to Security Head and insurer notified.','CRITICAL P1','Rule Engine'),
('INC-1010','2026-12-10 11:15:00','Event Ingestion','E-Way Bill Validity Lapsed','Vehicle detained at Vapi checkpost.','HIGH P2','GST EDI Feed'),
('INC-1011','2026-12-10 11:05:00','Event Ingestion','Fire Alarm Block C','Smoke detectors triggered in Bhiwandi Block C.','CRITICAL P1','Facility Fire Panel'),
('INC-1011','2026-12-10 11:12:00','Impact Propagation','5 Shipments Affected','Outbound docks halted; 6 POs impacted.','CRITICAL P1','Impact Engine'),
('INC-1012','2026-12-10 10:58:00','Event Ingestion','Cold Room Power Loss','Grid failure and DG start failure recorded.','CRITICAL P1','Cold Room Sensor'),
('INC-1013','2026-12-10 10:45:00','Exception Detection','Strike Blockade at Hosur','Truck unions halted inter-state movement.','HIGH P2','Event Correlator');

-- 14. RECOVERY EXECUTIONS
INSERT IGNORE INTO `recovery_executions`
(`execution_id`,`incident_id`,`strategy_id`,`strategy_name`,`dispatched_at`,`estimated_rendezvous_at`,`status`,`assigned_partner`,`vehicle_id`,`current_location`,`action_notes`)
VALUES
('EXEC-903','INC-1006','STRAT-01','Priority Gate Slot + Pre-Clearance','2026-12-10 12:10:00','2026-12-10 13:40:00','Dispatched','SeaLink Haulage','TN-04-CH-2210','Chennai Port Gate 4','Pre-cleared documents submitted.'),
('EXEC-904','INC-1007','STRAT-01','SH-37 Detour via Nellore-Kavali','2026-12-10 11:58:00','2026-12-10 14:20:00','In Transit','AndhraFreight','AP-39-TV-540','Naidupeta Junction','Escort pilot active on detour.'),
('EXEC-905','INC-1008','STRAT-01','Relief Driver Swap at Adilabad','2026-12-10 11:45:00','2026-12-10 12:25:00','Completed','Vindhya Roadways','MH-31-DT-775','Adilabad','Relief driver took over.'),
('EXEC-906','INC-1009','STRAT-01','Escort Interception + Seal Audit','2026-12-10 11:35:00','2026-12-10 12:30:00','Rendezvous','SafeHaul Secure','HR-26-SH-318','Kanpur Bypass','Seal audit in progress.'),
('EXEC-907','INC-1010','STRAT-01','E-Way Bill Extension + Clearance Letter','2026-12-10 11:30:00','2026-12-10 12:00:00','Completed','GujaratCargo','GJ-05-BX-4410','Vapi Checkpost','Extension filed and vehicle released.'),
('EXEC-908','INC-1011','STRAT-01','Block A Staging + Taloja Overflow','2026-12-10 11:25:00','2026-12-10 12:30:00','Dispatched','InhouseOps','MH-04-WH-0C','Bhiwandi Block A','Contingency labour mobilised.'),
('EXEC-909','INC-1012','STRAT-01','Port Reefer Yard Transfer + Genset','2026-12-10 11:10:00','2026-12-10 11:50:00','Rendezvous','CoolChain Kerala','KL-07-CC-902','Willingdon Island','Pallets moving to reefer yard.'),
('EXEC-910','INC-1013','STRAT-01','Escorted Convoy with Exempt Permit','2026-12-10 11:00:00','2026-12-10 13:00:00','In Transit','TamilFleet','TN-70-HS-612','Hosur Border','Convoy formed.'),
('EXEC-911','INC-1014','STRAT-01','Mathura NH-19 Bypass','2026-12-10 10:50:00','2026-12-10 15:35:00','In Transit','DelhiExpress','UP-16-DX-120','Mathura Exit','Diversion active.'),
('EXEC-912','INC-1015','STRAT-01','Priority Destuffing + Road Haul','2026-12-10 12:20:00','2026-12-10 18:00:00','Awaiting Approval','RailLink ICD','DL-01-RK-77','Tughlakabad ICD','Pending slot confirmation.');

-- 15. APPROVAL LOGS
INSERT IGNORE INTO `manager_approval_logs` (`incident_id`,`strategy_id`,`strategy_name`,`approved_by`,`approved_at`,`approval_tier`,`notes`)
VALUES
('INC-1006','STRAT-01','Priority Gate Slot + Pre-Clearance','Alex Mercer','2026-12-10 12:08:00','Tier 1 Auto-Approved','Within petty expedite limit.'),
('INC-1007','STRAT-01','SH-37 Detour via Nellore-Kavali','Alex Mercer','2026-12-10 11:57:00','Tier 1 Auto-Approved','Medical supply continuity.'),
('INC-1008','STRAT-01','Relief Driver Swap at Adilabad','Priya Nair','2026-12-10 11:44:00','Tier 1 Auto-Approved','Compliance remedy.'),
('INC-1009','STRAT-01','Escort Interception + Seal Audit','Rahul Verma','2026-12-10 11:34:00','Tier 2 Manager Approved','Security Head sign-off.'),
('INC-1010','STRAT-01','E-Way Bill Extension + Clearance Letter','Priya Nair','2026-12-10 11:29:00','Tier 1 Auto-Approved','Statutory compliance.'),
('INC-1011','STRAT-01','Block A Staging + Taloja Overflow','Meera Iyer','2026-12-10 11:24:00','Tier 3 Regional Head Approved','Exceeds Tier 2 limit.'),
('INC-1012','STRAT-01','Port Reefer Yard Transfer + Genset','Alex Mercer','2026-12-10 11:09:00','Tier 2 Manager Approved','Export cargo protection.'),
('INC-1013','STRAT-01','Escorted Convoy with Exempt Permit','Rahul Verma','2026-12-10 10:58:00','Tier 2 Manager Approved','Strike-exempt permit verified.'),
('INC-1014','STRAT-01','Mathura NH-19 Bypass','Priya Nair','2026-12-10 10:49:00','Tier 1 Auto-Approved','Routine diversion.'),
('INC-1015','STRAT-01','Priority Destuffing + Road Haul','Alex Mercer','2026-12-10 12:18:00','Tier 1 Auto-Approved','Within slot-fee limit.');

-- 16. TRUST SCORES
INSERT IGNORE INTO `accountability_trust_scores`
(`incident_id`,`recovery_strategy_id`,`predicted_recovery_time_mins`,`actual_recovery_time_mins`,`trust_score_pct`,`prediction_accuracy_grade`,`variance_reason`,`evaluated_at`)
VALUES
('INC-1006','STRAT-01',90,104,88.50,'Moderate Confidence (Grade B)','Gate slot delayed 14 minutes by yard queue.','2026-12-10 14:10:00'),
('INC-1007','STRAT-01',140,152,90.10,'High Confidence (Grade A)','Single-lane detour slowed speed.','2026-12-10 14:50:00'),
('INC-1008','STRAT-01',40,38,96.80,'High Confidence (Grade A)','Relief driver arrived early.','2026-12-10 12:30:00'),
('INC-1009','STRAT-01',55,62,86.40,'Moderate Confidence (Grade B)','Audit took longer due to serial reconciliation.','2026-12-10 12:45:00'),
('INC-1010','STRAT-01',30,27,97.20,'High Confidence (Grade A)','Online extension processed quickly.','2026-12-10 12:05:00'),
('INC-1011','STRAT-01',65,81,78.30,'Low Confidence (Grade C)','Fire authority access delay.','2026-12-10 13:00:00'),
('INC-1012','STRAT-01',40,36,95.60,'High Confidence (Grade A)','Genset hookup completed faster.','2026-12-10 11:55:00'),
('INC-1013','STRAT-01',120,135,84.70,'Moderate Confidence (Grade B)','Convoy assembly delayed.','2026-12-10 13:20:00'),
('INC-1014','STRAT-01',285,290,94.10,'High Confidence (Grade A)','Minor congestion at Mathura exit.','2026-12-10 15:40:00'),
('INC-1015','STRAT-01',360,350,92.30,'High Confidence (Grade A)','Slot confirmed earlier than predicted.','2026-12-10 18:10:00');