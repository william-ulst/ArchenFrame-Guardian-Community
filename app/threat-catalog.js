/* CE04 defensive coverage catalogue: invented normalized observation fixtures, never executable attacks. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.GuardianThreatCatalog=factory();})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const effect=(id,title,description,required,frames)=>({id,title,description,required,coverage:"EFFECT_PROXY",frames});
const quality=(id,title,description,required,fault)=>({id,title,description,required,coverage:"QUALITY_GATE",fault});
const gap=(id,title,description,required)=>({id,title,description,required,coverage:"TELEMETRY_GAP"});
// These are dimensionless observations in the original toy fixtures, not site limits or physical attack recipes.
const s={
power:[
effect("P01","Voltage telemetry falsification","Model one reported voltage signal disagreeing with the other grid signals.","Independent trusted voltage and provenance measurements.",[["1/2","0","0"],["1","0","0"],["3/2","0","0"]]),
effect("P02","Frequency measurement manipulation","Model a changing reported frequency while output remains near its reference.","Independent frequency and time-quality evidence.",[["0","0","-1/4"],["0","0","-3/4"],["0","0","-3/2"]]),
effect("P03","Unauthorized load-control changes","Test an observable delivered-power excursion; authorization is not inferred.","Authorized command audit and load-control history.",[["0","1/2","0"],["0","3/2","-1/4"],["1/4","2","-1/2"]]),
effect("P04","Power-flow inconsistencies","Compare divergent reported voltage and delivered-power observations.","Topology-aware power-flow and metering evidence.",[["1/2","-1/2","0"],["3/4","-1","1/4"],["1","-3/2","1/4"]]),
quality("P05","Substation communications compromise","Model a required grid observation becoming unavailable.","Substation network/communications logs and device identity.","missing"),
gap("P06","Protective-system interference","Protective-device integrity can change without altering the three modeled signals.","Protection relay status, configuration integrity and event logs."),
effect("P07","Generation-control manipulation","Model delivered-power variation with a changing frequency indication.","Generation controls, dispatch orders and command logs.",[["0","-1/2","-1/2"],["0","-1","-3/4"],["0","-3/2","-1"]]),
effect("P08","Distributed energy resource compromise","Evaluate an illustrative voltage/output deviation; device compromise itself needs separate evidence.","DER inventory, inverter status and authenticated device logs.",[["1/4","-1/4","0"],["3/4","-3/4","0"],["5/4","-1","0"]]),
effect("P09","Metering-data manipulation","Test a reported power-meter inconsistency.","Trusted redundant metering and signed provenance.",[["0","-1/2","0"],["0","-5/4","0"],["0","-3/2","0"]]),
quality("P10","Grid timing and synchronization anomalies","Assess a stale input rather than assuming its timestamp is trustworthy.","Time-source integrity and authenticated timestamps.","stale"),
effect("P11","Unexpected equipment availability changes","Test a decrease in delivered power with other signals changing.","Equipment/availability events and independent confirmation.",[["-1/4","-3/4","0"],["-1/2","-3/2","0"],["-3/4","-2","-1/4"]]),
effect("P12","Cascading grid disruption","Evaluate a multivariable evolving operational disturbance, not a causal grid model.","Validated grid topology, physical dynamic model and event timing.",[["-1/2","0","0"],["-1","-1/2","0"],["-3/2","-1","-1/2"],["-2","-3/2","-1"]])
],
banking:[
effect("B01","Transaction-data manipulation","Model requests and completed settlements diverging.","Trusted transaction integrity and reconciliation records.",[["1/2","-1/2","0"],["1","-1","0"],["3/2","-3/2","1/4"]]),
effect("B02","Unauthorized payment activity","Assess an abnormal aggregate transaction/settlement increase; authorization is not inferred.","Transaction-level authorization and payment fraud evidence.",[["3/4","1/2","0"],["3/2","1","0"],["2","3/2","0"]]),
effect("B03","Settlement-record inconsistencies","Examine lower settlements relative to request activity.","Reconciled ledger and settlement records.",[["0","-1/2","0"],["1/4","-1","1/4"],["1/4","-3/2","1/2"]]),
gap("B04","ATM system compromise","Aggregate banking measurements do not establish ATM integrity.","ATM security, authorization and device event logs."),
gap("B05","Card authorization manipulation","Card-level authorization decisions are not present in this model.","Card authorization event feed and fraud controls."),
gap("B06","Account-balance integrity violations","Account-level balance integrity cannot be determined from aggregate counts.","Account ledger, independent reconciliation and authorization records."),
effect("B07","Online banking availability disruption","Evaluate transaction completion decrease and processing-delay increase.","Availability monitoring and service incident records.",[["-1/2","-3/4","1/2"],["-1","-3/2","1"],["-3/2","-2","3/2"]]),
effect("B08","Payment-processing congestion","Model elevated requests and delay with constrained settlement throughput.","Payment queue depth and service capacity metrics.",[["1/2","0","1/2"],["1","-1/4","1"],["3/2","-1/2","2"]]),
quality("B09","Financial messaging compromise","Assess a missing required banking observation; message compromise is not established.","Authenticated financial messages, message integrity and event history.","missing"),
quality("B10","Duplicate or replayed transactions","Test duplicate observation sequence rejection, not transaction replay detection.","Unique transaction identifiers and deduplication records.","sequence"),
gap("B11","Reconciliation-system compromise","Three aggregate channels cannot establish integrity of reconciliation software.","Independent reconciliation results and software audit."),
effect("B12","Coordinated fraudulent transaction anomalies","Test a repeated abnormal aggregate pattern; fraud requires additional evidence.","Transaction-level fraud and customer authorization evidence.",[["1","3/2","0"],["0","0","0"],["0","0","0"],["3/2","2","1/4"]])
],
water:[
effect("W01","Pressure measurement falsification","Test a pressure reading diverging from reservoir and flow observations.","Independent pressure measurement and authenticated provenance.",[["0","1/2","0"],["0","1","0"],["0","3/2","0"]]),
effect("W02","Flow measurement manipulation","Model an isolated reported distribution-flow decrease.","Trusted redundant flow measurement and provenance.",[["0","0","-1/2"],["0","0","-1"],["0","0","-3/2"]]),
effect("W03","Reservoir-level telemetry compromise","Model reported reservoir level drifting from the other observations.","Independent level measurement and source integrity.",[["1/4","0","0"],["3/4","0","0"],["5/4","0","0"]]),
effect("W04","Unauthorized pump-control changes","Examine a pressure and flow disturbance; authorization requires command logs.","Authorized pump-state history and command audit.",[["0","-1/2","-1/4"],["0","-1","-3/4"],["0","-3/2","-5/4"]]),
effect("W05","Valve-status inconsistencies","Model pressure and flow diverging; actual valve status is not observed.","Valve position/feedback and independent flow/pressure evidence.",[["0","1/2","-1/2"],["1/4","1","-1"],["1/4","3/2","-3/2"]]),
gap("W06","Treatment-process manipulation","Treatment-state measurements are not in this three-signal model.","Treatment stage status and approved process instrumentation."),
gap("W07","Chemical-dosing measurement anomalies","Dosing variables are not monitored by the current fixture.","Authorized dosing measurement and independent quality observations."),
gap("W08","Water-quality sensor compromise","The current fixture has no water-quality sensor channel.","Independent water-quality sensors, source validation and calibration."),
quality("W09","Loss of SCADA communications","Verify incomplete required evidence causes mathematical withholding.","SCADA communications and connection-health records.","missing"),
gap("W10","Alarm-system interference","A suppressed alarm need not alter reservoir, pressure or flow readings.","Independent alarm status, alarm audit and integrity logs."),
effect("W11","Unexpected equipment-state changes","Model pressure/output variation without inferring a specific equipment state.","Equipment-state feedback and maintenance logs.",[["-1/4","-3/4","0"],["-1/4","-3/2","-1/2"],["-1/2","-2","-1"]]),
effect("W12","Distribution-network disruption","Evaluate a changing network-level water observation discrepancy.","Site topology, independent measurements and service status.",[["0","0","-1/2"],["-1/4","-1/2","-1"],["-1/2","-1","-3/2"],["-3/4","-3/2","-2"]])
],
telecom:[
effect("T01","Network traffic flooding","Test higher offered traffic with constrained delivery and greater latency.","Traffic counters and independent network/security evidence.",[["1/2","0","1/2"],["1","-1/4","1"],["2","-1/2","2"]]),
gap("T02","Routing-integrity compromise","Routing announcements and integrity are not present in the current traffic fixture.","Authenticated routing observations and routing integrity monitoring."),
quality("T03","Signaling-system disruption","Test unavailable network measurement evidence rather than claim signaling attribution.","Signaling health, protocol and connection event telemetry.","missing"),
effect("T04","Unusual packet-loss patterns","Model an offered/delivered traffic difference; packet loss needs independent measurement.","Packet delivery/loss metrics and traffic alignment.",[["0","-1/2","0"],["0","-1","1/4"],["0","-3/2","1/2"]]),
effect("T05","Latency manipulation or abnormal delay","Test an isolated latency increase.","Independent timing and latency telemetry.",[["0","0","1/4"],["0","0","3/4"],["0","0","3/2"]]),
gap("T06","Network management compromise","Management-plane compromise can be silent to aggregate observations.","Authenticated management configuration and access logs."),
effect("T07","Cellular service availability disruption","Model reduced delivered traffic and delay increase, not specific cellular attribution.","Service availability and cellular access network measurements.",[["-1/2","-3/4","1/2"],["-1","-3/2","1"],["-3/2","-2","3/2"]]),
gap("T08","Domain-name service compromise","DNS transactions and integrity are not measured in this fixture.","Resolver telemetry and authenticated DNS monitoring."),
quality("T09","Timing and synchronization faults","Verify rejection of stale input; no timing-source diagnosis.","Trusted timing and source-quality monitoring.","stale"),
gap("T10","Subscriber authentication compromise","Aggregate throughput cannot identify subscriber account compromise.","Subscriber authentication and identity-security logs."),
gap("T11","Unauthorized communications interception","Interception can leave traffic and latency unchanged.","Authorized security monitoring and confidentiality incident evidence."),
effect("T12","Network virtualization and service-platform compromise","Test service-degradation effects only.","Platform integrity, orchestration logs and service health.",[["1/4","-1/2","1/4"],["1/2","-1","3/4"],["1","-3/2","5/4"]])
],
industry:[
effect("I01","Production-control compromise","Model completed production decreasing relative to material input.","Production-control audit and trusted process-state measurements.",[["0","-1/2","0"],["0","-1","-1/4"],["0","-3/2","-1/2"]]),
gap("I02","Unauthorized robotic-system changes","Robot state, motion and command authorization are not monitored.","Robot-controller events, authorized commands and safety status."),
effect("I03","Equipment sensor falsification","Model an isolated reported material-input discrepancy.","Independent sensor evidence and integrity logs.",[["1/2","0","0"],["1","0","0"],["3/2","0","0"]]),
gap("I04","Process-parameter manipulation","Process-specific temperatures, settings and machine parameters are absent.","Authorized process settings and independent instrumentation."),
effect("I05","Unexpected production-line interruptions","Test a sustained production-output reduction.","Production-line state, service health and downtime records.",[["0","-3/4","-1/4"],["0","-3/2","-1/2"],["0","-2","-1"]]),
gap("I06","Quality-control data manipulation","Quality inspection results are not part of the current aggregate fixture.","Independent inspections, product-quality and integrity records."),
gap("I07","Inventory-record corruption","Inventory ledgers are not observed by the current material/output/dispatch model.","Inventory reconciliation and independent asset records."),
gap("I08","Procurement-system compromise","Procurement authorization and supplier records are absent.","Purchase-order and identity/security audit logs."),
effect("I09","Warehouse-management disruption","Model reduced dispatch activity; warehouse software cause remains unknown.","Warehouse system availability and inventory events.",[["0","0","-1/2"],["0","0","-1"],["0","0","-3/2"]]),
effect("I10","Shipment and logistics data manipulation","Test reported dispatch departing from material and production observations.","Independent shipment records and authenticated dispatch events.",[["0","-1/4","1/2"],["0","-1/2","1"],["0","-3/4","3/2"]]),
gap("I11","Industrial maintenance-system compromise","Maintenance records and control-system integrity are not observed.","Maintenance authorization and asset integrity logs."),
gap("I12","Supplier software and device compromise","A compromised component may have no immediate production effect.","Software provenance, component inventory and security monitoring.")
],
integrated:[
effect("X01","Electricity-delivery disruption affecting multiple sectors","Test simultaneous modeled service disruptions with an electricity observation change; no causal attribution.","Validated cross-sector dependency and service-state evidence.",[["-1/2","0","0","0","0"],["-1","-1/4","-1/4","-1/2","-1/4"],["-3/2","-3/4","-1","-1","-3/4"]]),
effect("X02","Widespread communications disruption","Evaluate a multichannel service disturbance including communications.","Independently verified telecommunications status and dependency mapping.",[["0","0","0","-1/2","0"],["-1/4","-1/2","-1/4","-1","-1/4"],["-1/2","-1","-1/2","-3/2","-3/4"]]),
effect("X03","Water-service interruption affecting industrial operations","Test differing water and production observations in the integrated graph.","Water service availability and validated industrial dependency.",[["0","0","-1/2","0","0"],["0","0","-1","0","-1/4"],["0","0","-3/2","0","-1"]]),
effect("X04","Financial-service interruption affecting industrial continuity","Test differing transaction and production activity measurements.","Authenticated payment availability and validated commercial dependency.",[["0","-1/2","0","0","0"],["0","-1","0","0","-1/4"],["0","-3/2","0","0","-1"]]),
effect("X05","Industrial supply interruptions affecting maintenance","Test correlated modeled industrial and utility output discrepancies.","Supplier status, maintenance needs and validated dependency mapping.",[["0","0","0","0","-1/2"],["-1/4","0","-1/4","0","-1"],["-3/4","0","-1/2","0","-3/2"]]),
gap("X06","Shared software-provider compromise","The five service signals can remain nominal during a shared software compromise.","Software provenance, provider incident information and security-event feeds."),
effect("X07","Shared cloud or data-service disruption","Test simultaneous service discrepancies, not attribution to a cloud provider.","Shared service health and dependency records.",[["0","-1/2","0","-1/2","-1/4"],["0","-1","0","-1","-1/2"],["0","-3/2","0","-3/2","-1"]]),
gap("X08","Shared identity or authentication service compromise","Credentials can be compromised while operational metrics remain unchanged.","Shared identity provider events and security investigations."),
effect("X09","Cross-sector telemetry integrity violations","Test incompatible normalized observations across the five services.","Independent telemetry sources and authenticated provenance.",[["1/4","-1/4","1/4","-1/4","0"],["1/2","-1/2","1/2","-1/2","0"],["3/4","-3/4","3/4","-3/4","0"]]),
quality("X10","Shared timing and synchronization anomalies","Verify the stale-evidence gate across the unified observation inventory.","Trusted clock integrity and authenticated timestamp quality.","stale"),
effect("X11","Simultaneous multi-sector disturbances","Test synchronized subthreshold change followed by independent temporal assessment; the shared cause is unknown.","Independent sector evidence and validated common-cause dependencies.",[["1/10","1/10","1/10","1/10","1/10"],["1/5","1/5","1/5","1/5","1/5"],["2/5","2/5","2/5","2/5","2/5"],["4/5","4/5","4/5","4/5","4/5"]]),
effect("X12","Interdependent disruption and repeated failures","Test recurring multi-sector abnormalities during a modeled review interval.","Confirmed recovery state and independent incident records.",[["-3/2","-1","0","-1/2","0"],["-2","-3/2","-1/2","-1","-1/2"],["0","0","0","0","0"],["0","0","0","0","0"],["0","0","0","0","0"],["0","0","0","0","0"],["-3/2","-1","0","-1/2","-1/2"]])
]};
const universal=[
gap("U01","Phishing and social engineering","A deceptive message may not alter operational telemetry.","Mail security, user reports and identity-event logs."),
gap("U02","Credential theft and account compromise","Stolen credentials are not identifiable from aggregate physical or service observations alone.","Authentication, identity and access logs."),
gap("U03","Insider threats and privileged-access abuse","An unauthorized action may leave operational readings unchanged.","Privileged-access, command and change-audit logs."),
gap("U04","Software exploitation and unauthorized access","Operational observations alone cannot establish unauthorized access.","Endpoint, network and application security logs."),
gap("U05","Third-party and software supply-chain compromise","Supplier compromise may have no immediate measured impact.","Software provenance, inventory and trusted vendor incident evidence."),
gap("U06","Malware infection","Malware can be present without a measurable disturbance.","Endpoint security and malware investigation evidence."),
effect("U07","Ransomware and cyber extortion","Test a generic reduction in measured service availability, not ransomware identification.","Endpoint security, affected service status and incident records.","service"),
quality("U08","Destructive malware and data destruction","Model unavailable required observation evidence, not malware execution.","Endpoint, backup and data-integrity security records.","missing"),
effect("U09","Denial-of-service and distributed denial-of-service","Test a generic service disturbance, not DoS attribution.","Service availability, traffic and security logs.","service"),
gap("U10","Communications interception and impersonation","Confidentiality compromise can leave observed operations normal.","Trusted communications security and identity evidence."),
effect("U11","False-data injection and telemetry manipulation","Evaluate a reported local observation inconsistency; falsification requires redundant evidence.","Independent source and measurement integrity.","local"),
quality("U12","Data replay, stale observations and timing manipulation","Verify rejection of stale synthetic evidence.","Trusted time, transaction/sample identity and provenance.","stale"),
effect("U13","Unauthorized configuration and control changes","Test the possible observable process disturbance; authorization is not inferred.","Command authorization, configuration integrity and independent state.","local"),
quality("U14","Monitoring, alarm and security-system interference","Test missing required input as a data-quality advisory.","Independent monitoring/alarm health and security logs.","missing"),
gap("U15","Unauthorized network activity, lateral movement and persistence","Background malicious activity may not affect observed state.","Network/endpoint security and identity events."),
gap("U16","Espionage and data exfiltration","Data theft may be operationally silent.","Authorized network security and data-loss prevention evidence."),
gap("U17","Database and record-integrity compromise","The present aggregate samples do not establish record-level integrity.","Independent records, audit logs and reconciliation data."),
gap("U18","Backup and recovery-system compromise","Backup integrity can be affected before any production disturbance.","Backup integrity checks, recovery tests and security logs.")
];
function get(profile,id){return universal.find(x=>x.id===id)||s[profile]?.find(x=>x.id===id)||null;}
function casesFor(profile){return s[profile]||[];}
return Object.freeze({sectors:s,universal,casesFor,get,counts:{universal:18,sector:60,cross:12,total:90}});
});
