(() => {
"use strict";
const C = {"swarmView":{"root_id":"swarm-core","swarm_node_count":28,"node_count":28,"edge_count":27,"boundary_count":1,"nodes":[{"id":"swarm-core","label":"Swarm Coordinator Core","short_label":"Coordinator Core","ring":"core","sector":"core","domain":"the-swarm","kind":"core","host":"shared","angle_deg":0,"elevation_units":0,"shell_tilt_deg":0,"origin":"homer","color_role":"core-gold","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-relay","label":"Swarm Relay","short_label":"Relay","ring":"relay","sector":"relay","domain":"the-swarm","kind":"relay","host":"shared","angle_deg":13,"elevation_units":140,"shell_tilt_deg":11,"origin":"homer","color_role":"provider-violet","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-router","label":"Swarm Router","short_label":"Router","ring":"relay","sector":"relay","domain":"the-swarm","kind":"relay","host":"shared","angle_deg":73,"elevation_units":-132,"shell_tilt_deg":11,"origin":"homer","color_role":"provider-violet","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-scheduler","label":"Swarm Scheduler","short_label":"Scheduler","ring":"relay","sector":"relay","domain":"the-swarm","kind":"relay","host":"shared","angle_deg":133,"elevation_units":69,"shell_tilt_deg":11,"origin":"homer","color_role":"provider-violet","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-message-bus","label":"Swarm Message Bus","short_label":"Message Bus","ring":"relay","sector":"relay","domain":"the-swarm","kind":"relay","host":"shared","angle_deg":193,"elevation_units":-74,"shell_tilt_deg":11,"origin":"homer","color_role":"provider-violet","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-ledger","label":"Swarm Ledger","short_label":"Ledger","ring":"relay","sector":"relay","domain":"the-swarm","kind":"relay","host":"shared","angle_deg":253,"elevation_units":32,"shell_tilt_deg":11,"origin":"homer","color_role":"provider-violet","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-consensus","label":"Swarm Consensus","short_label":"Consensus","ring":"relay","sector":"relay","domain":"the-swarm","kind":"relay","host":"shared","angle_deg":313,"elevation_units":-30,"shell_tilt_deg":11,"origin":"homer","color_role":"provider-violet","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-worker-pod-alpha","label":"Swarm Worker Pod Alpha","short_label":"Worker Pod Alpha","ring":"workers","sector":"workers","domain":"the-swarm","kind":"worker","host":"shared","angle_deg":26,"elevation_units":140,"shell_tilt_deg":22,"origin":"homer","color_role":"projection-teal","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-worker-pod-beta","label":"Swarm Worker Pod Beta","short_label":"Worker Pod Beta","ring":"workers","sector":"workers","domain":"the-swarm","kind":"worker","host":"shared","angle_deg":71,"elevation_units":-132,"shell_tilt_deg":22,"origin":"homer","color_role":"projection-teal","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-worker-pod-gamma","label":"Swarm Worker Pod Gamma","short_label":"Worker Pod Gamma","ring":"workers","sector":"workers","domain":"the-swarm","kind":"worker","host":"shared","angle_deg":116,"elevation_units":69,"shell_tilt_deg":22,"origin":"homer","color_role":"projection-teal","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-skills","label":"Swarm Skills","short_label":"Skills","ring":"workers","sector":"workers","domain":"the-swarm","kind":"worker","host":"shared","angle_deg":161,"elevation_units":-74,"shell_tilt_deg":22,"origin":"homer","color_role":"projection-teal","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-plugins","label":"Swarm Plugins","short_label":"Plugins","ring":"workers","sector":"workers","domain":"the-swarm","kind":"worker","host":"shared","angle_deg":206,"elevation_units":32,"shell_tilt_deg":22,"origin":"homer","color_role":"projection-teal","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-memory","label":"Swarm Memory","short_label":"Memory","ring":"workers","sector":"workers","domain":"the-swarm","kind":"worker","host":"shared","angle_deg":251,"elevation_units":-30,"shell_tilt_deg":22,"origin":"homer","color_role":"projection-teal","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-sandbox","label":"Swarm Sandbox","short_label":"Sandbox","ring":"workers","sector":"workers","domain":"the-swarm","kind":"worker","host":"shared","angle_deg":296,"elevation_units":7,"shell_tilt_deg":22,"origin":"homer","color_role":"projection-teal","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-vector-index","label":"Swarm Vector Index","short_label":"Vector Index","ring":"workers","sector":"workers","domain":"the-swarm","kind":"worker","host":"shared","angle_deg":341,"elevation_units":-96,"shell_tilt_deg":22,"origin":"homer","color_role":"projection-teal","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-channel-router","label":"Swarm Channel Router","short_label":"Channel Router","ring":"channels","sector":"channels","domain":"the-swarm","kind":"channels","host":"shared","angle_deg":39,"elevation_units":140,"shell_tilt_deg":33,"origin":"homer","color_role":"gateway-ice","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-channel-durable-object","label":"Swarm Channel Durable Object","short_label":"Channel Durable Object","ring":"channels","sector":"channels","domain":"the-swarm","kind":"channels","host":"shared","angle_deg":99,"elevation_units":-132,"shell_tilt_deg":33,"origin":"homer","color_role":"gateway-ice","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-message-ingress","label":"Swarm Message Ingress","short_label":"Message Ingress","ring":"channels","sector":"channels","domain":"the-swarm","kind":"channels","host":"shared","angle_deg":159,"elevation_units":69,"shell_tilt_deg":33,"origin":"homer","color_role":"gateway-ice","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-channel-registry","label":"Swarm Channel Registry","short_label":"Channel Registry","ring":"channels","sector":"channels","domain":"the-swarm","kind":"channels","host":"shared","angle_deg":219,"elevation_units":-74,"shell_tilt_deg":33,"origin":"homer","color_role":"gateway-ice","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-stream-publisher","label":"Swarm Stream Publisher","short_label":"Stream Publisher","ring":"channels","sector":"channels","domain":"the-swarm","kind":"channels","host":"shared","angle_deg":279,"elevation_units":32,"shell_tilt_deg":33,"origin":"homer","color_role":"gateway-ice","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-delivery-queue","label":"Swarm Delivery Queue","short_label":"Delivery Queue","ring":"channels","sector":"channels","domain":"the-swarm","kind":"channels","host":"shared","angle_deg":339,"elevation_units":-30,"shell_tilt_deg":33,"origin":"homer","color_role":"gateway-ice","boundary_id":"none","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-gateway","label":"Swarm Gateway","short_label":"Gateway","ring":"perimeter","sector":"perimeter","domain":"the-swarm","kind":"perimeter","host":"shared","angle_deg":52,"elevation_units":140,"shell_tilt_deg":44,"origin":"homer","color_role":"governance-amber","boundary_id":"b-swarm-perimeter","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-allowlist","label":"Swarm Allowlist","short_label":"Allowlist","ring":"perimeter","sector":"perimeter","domain":"the-swarm","kind":"perimeter","host":"shared","angle_deg":103,"elevation_units":-132,"shell_tilt_deg":44,"origin":"homer","color_role":"governance-amber","boundary_id":"b-swarm-perimeter","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-rate-limiter","label":"Swarm Rate Limiter","short_label":"Rate Limiter","ring":"perimeter","sector":"perimeter","domain":"the-swarm","kind":"perimeter","host":"shared","angle_deg":155,"elevation_units":69,"shell_tilt_deg":44,"origin":"homer","color_role":"governance-amber","boundary_id":"b-swarm-perimeter","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-egress-guard","label":"Swarm Egress Guard","short_label":"Egress Guard","ring":"perimeter","sector":"perimeter","domain":"the-swarm","kind":"perimeter","host":"shared","angle_deg":206,"elevation_units":-74,"shell_tilt_deg":44,"origin":"homer","color_role":"governance-amber","boundary_id":"b-swarm-perimeter","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-collector","label":"Swarm Collector","short_label":"Collector","ring":"perimeter","sector":"perimeter","domain":"the-swarm","kind":"perimeter","host":"shared","angle_deg":258,"elevation_units":32,"shell_tilt_deg":44,"origin":"homer","color_role":"governance-amber","boundary_id":"b-swarm-perimeter","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-audit","label":"Swarm Audit","short_label":"Audit","ring":"perimeter","sector":"perimeter","domain":"the-swarm","kind":"perimeter","host":"shared","angle_deg":309,"elevation_units":-30,"shell_tilt_deg":44,"origin":"homer","color_role":"governance-amber","boundary_id":"b-swarm-perimeter","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0},{"id":"swarm-health","label":"Swarm Health","short_label":"Health","ring":"perimeter","sector":"perimeter","domain":"the-swarm","kind":"perimeter","host":"shared","angle_deg":1,"elevation_units":7,"shell_tilt_deg":44,"origin":"homer","color_role":"governance-amber","boundary_id":"b-swarm-perimeter","architecture_state":"declared","default_disabled":false,"observed_utc":"unknown","stale_after_utc":"unknown","active_count":-1,"depth":-1,"arrival_count":-1,"activity_epoch":-1,"freshness":"unwired","status":"unknown","load":"unknown","pulse_intensity":0}],"edges":[{"id":"swarm-core:swarm-relay:data","source":"swarm-core","target":"swarm-relay","source_zone":"core","target_zone":"relay","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-core:swarm-router:data","source":"swarm-core","target":"swarm-router","source_zone":"core","target_zone":"relay","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-core:swarm-scheduler:data","source":"swarm-core","target":"swarm-scheduler","source_zone":"core","target_zone":"relay","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-core:swarm-message-bus:data","source":"swarm-core","target":"swarm-message-bus","source_zone":"core","target_zone":"relay","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-core:swarm-ledger:data","source":"swarm-core","target":"swarm-ledger","source_zone":"core","target_zone":"relay","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-core:swarm-consensus:data","source":"swarm-core","target":"swarm-consensus","source_zone":"core","target_zone":"relay","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-scheduler:swarm-worker-pod-alpha:data","source":"swarm-scheduler","target":"swarm-worker-pod-alpha","source_zone":"relay","target_zone":"workers","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-router:swarm-worker-pod-beta:data","source":"swarm-router","target":"swarm-worker-pod-beta","source_zone":"relay","target_zone":"workers","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-scheduler:swarm-worker-pod-gamma:data","source":"swarm-scheduler","target":"swarm-worker-pod-gamma","source_zone":"relay","target_zone":"workers","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-relay:swarm-skills:data","source":"swarm-relay","target":"swarm-skills","source_zone":"relay","target_zone":"workers","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-scheduler:swarm-plugins:data","source":"swarm-scheduler","target":"swarm-plugins","source_zone":"relay","target_zone":"workers","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-router:swarm-memory:data","source":"swarm-router","target":"swarm-memory","source_zone":"relay","target_zone":"workers","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-scheduler:swarm-sandbox:data","source":"swarm-scheduler","target":"swarm-sandbox","source_zone":"relay","target_zone":"workers","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-relay:swarm-vector-index:data","source":"swarm-relay","target":"swarm-vector-index","source_zone":"relay","target_zone":"workers","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-router:swarm-channel-router:data","source":"swarm-router","target":"swarm-channel-router","source_zone":"relay","target_zone":"channels","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-ledger:swarm-channel-durable-object:data","source":"swarm-ledger","target":"swarm-channel-durable-object","source_zone":"relay","target_zone":"channels","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-message-bus:swarm-message-ingress:data","source":"swarm-message-bus","target":"swarm-message-ingress","source_zone":"relay","target_zone":"channels","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-consensus:swarm-channel-registry:data","source":"swarm-consensus","target":"swarm-channel-registry","source_zone":"relay","target_zone":"channels","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-router:swarm-stream-publisher:data","source":"swarm-router","target":"swarm-stream-publisher","source_zone":"relay","target_zone":"channels","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-ledger:swarm-delivery-queue:data","source":"swarm-ledger","target":"swarm-delivery-queue","source_zone":"relay","target_zone":"channels","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-channel-router:swarm-gateway:data","source":"swarm-channel-router","target":"swarm-gateway","source_zone":"channels","target_zone":"perimeter","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-gateway:swarm-allowlist:data","source":"swarm-gateway","target":"swarm-allowlist","source_zone":"perimeter","target_zone":"perimeter","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-gateway:swarm-rate-limiter:data","source":"swarm-gateway","target":"swarm-rate-limiter","source_zone":"perimeter","target_zone":"perimeter","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-channel-registry:swarm-egress-guard:data","source":"swarm-channel-registry","target":"swarm-egress-guard","source_zone":"channels","target_zone":"perimeter","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-stream-publisher:swarm-collector:data","source":"swarm-stream-publisher","target":"swarm-collector","source_zone":"channels","target_zone":"perimeter","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-ledger:swarm-audit:data","source":"swarm-ledger","target":"swarm-audit","source_zone":"relay","target_zone":"perimeter","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"},{"id":"swarm-consensus:swarm-health:data","source":"swarm-consensus","target":"swarm-health","source_zone":"relay","target_zone":"perimeter","kind":"data","origin":"homer","host":"shared","architecture_state":"declared","evidence":"declared","rate_per_minute":-1,"packet_eligible":false,"observed_utc":"unknown","stale_after_utc":"unknown"}],"rings":[{"id":"core","ordinal":0,"radius_units":0},{"id":"relay","ordinal":1,"radius_units":94},{"id":"workers","ordinal":2,"radius_units":146},{"id":"channels","ordinal":3,"radius_units":178},{"id":"perimeter","ordinal":4,"radius_units":214}],"boundaries":[{"id":"b-swarm-perimeter","label":"Swarm Gateway & Allowlist","shell_tilt_deg":16,"elevation_units":0,"color_role":"boundary-crimson","member_count":7}],"presets":[{"id":"full","ordinal":1,"disabled":false},{"id":"the-swarm","ordinal":6,"disabled":false}],"profile":"the-swarm","coverage":"missing","alerts":[],"quota":[],"workers":[],"queue":[],"session_log":[],"orchestrator":[],"verification":[]},"profiles":["the-swarm"],"ringOrder":{"core":0,"relay":1,"workers":2,"channels":3,"perimeter":4},"shellRadius":{"core":0,"hosts":151,"lanes":181,"governance":200},"swarmRadius":{"relay":94,"workers":146,"channels":178,"perimeter":214},"colors":{"core-gold":"#E8920C","provider-violet":"#6E3BFF","provider-magenta":"#C9188F","store-cobalt":"#1E5BFF","projection-teal":"#00BFA5","governance-amber":"#E87A14","boundary-crimson":"#E01E4F","gateway-ice":"#3BA8E8","swarm-cyan":"#00C8FF"},"limits":{"tour_orbit_ms":7000,"tour_fly_ms":2000,"idle_resume_ms":10000,"per_node_spark_cap":6,"spark_cap":48,"packets_per_edge":3,"packet_cap":48,"frame_window_ms":5000,"active_fps_floor":20},"fx":{"fly_ms":650,"fit_ms":700,"drawer_ms":180,"hover_ms":120,"drag_px":6,"drag_px_touch":10,"hit_px":14,"fallback_px":18,"damping":0.08,"rotate":0.85,"zoom":0.8,"pan":0.9,"dim":0.35,"label_pass_ms":100,"label_budget":[18,28,44],"star_count":900,"ripple_cap":8,"demo_packet_cap":64,"demo_ambient_ms":[2600,5200],"demo_hop_ms":420,"demo_travel_ms":700,"demo_depth":4,"demo_fanout":4,"demo_max_hops":40,"burst_cooldown_ms":1200,"drawer_px":340,"index_px":280,"minimap_px":168,"ticker_px":28},"diagnostics":["alerts","quota","workers","queue","session_log","orchestrator","verification"]};

const U = "unknown";
const ascii = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const assert = ok => { if (!ok) throw new Error("Invalid topology scene"); };
const canonical = value => {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  return "{" + Object.keys(value).sort(ascii).map(k => JSON.stringify(k) + ":" + canonical(value[k])).join(",") + "}";
};
const same = (a, b) => canonical(a) === canonical(b);

const clock = stamp => {
  const time = Date.parse(stamp);
  assert(!stamp.startsWith("0000") && Number.isFinite(time) &&
    new Date(time).toISOString().replace(".000Z","Z") === stamp);
  return time;
};
const pulse = n => {
  if (n.freshness !== "current" || n.status === U) return 0;
  if (n.status === "crit") return 96;
  if (n.status === "warn") return 82;
  if (n.arrival_count > 0) return 80 + Math.min(20,n.arrival_count);
  const work = Math.max(n.active_count,n.depth, n.load === "high" ? 5 : n.load === "mid" ? 1 : 0);
  return work > 0 ? 50 + 5*Math.min(5,work) : 15;
};
const rad = degrees => degrees * Math.PI / 180;
const angular = (a,b) => Math.min(Math.abs(a-b), 360-Math.abs(a-b));
const order = (a,b) => C.ringOrder[a.ring] - C.ringOrder[b.ring] || a.angle_deg-b.angle_deg || ascii(a.id,b.id);
const world = n => {
  if (n.ring === "core") return [0, 0, 0];
  const theta = rad(n.angle_deg), height = n.elevation_units;
  const wave = 3 * theta + height * 0.041;
  const latitude = rad(0.45 * height + 8 * Math.sin(wave));
  const longitude = theta + rad(15 * Math.sin(2 * theta + 0.024 * height) + 0.24 * n.shell_tilt_deg);
  const radius = (C.swarmRadius[n.ring] ?? C.shellRadius[n.ring]) + 13 * Math.cos(wave + latitude);
  const horizontal = radius * Math.cos(latitude);
  return [horizontal * Math.sin(longitude), radius * Math.sin(latitude), -horizontal * Math.cos(longitude)];
};
const project = ([x,y,z]) => [.80*x + .60*z, .36*x - .80*y - .48*z];
const nodeSize = n => n.ring === "core" ? 14 : n.kind === "provider" ? 10 : 8;
function geometry(scene) {
  const points = new Map(scene.nodes.map(n => [n.id,world(n)]));
  const shells = new Map(scene.boundaries.map(b => {
    const members = scene.nodes.filter(n => n.boundary_id === b.id);
    const locations = members.map(n => points.get(n.id));
    const average = i => locations.reduce((sum,p) => sum+p[i],0)/Math.max(1,locations.length);
    const center = [average(0),average(1),average(2)];
    const furthest = Math.max(0,...locations.map(p => Math.hypot(...p.map((n,i) => n-center[i]))));
    return [b.id,{center, radius:Math.max(18,furthest + Math.max(0,...members.map(nodeSize)) + 12),
                  tilt:rad(b.shell_tilt_deg), members:members.map(n => n.id), color:C.colors[b.color_role], label:b.label}];
  }));
  return {points, shells, rootId:scene.root_id};
}
const boundaryPoint = (b, angle) => {
  const z = Math.sin(angle) * b.radius;
  return [b.center[0] + Math.cos(angle) * b.radius,
          b.center[1] - Math.sin(b.tilt) * z,
          b.center[2] + Math.cos(b.tilt) * z];
};
const matches = (n, query) => query.normalize("NFKC").toLowerCase().trim().split(/\s+/).every(word => {
  let i = 0;
  for (const c of (n.label + " " + n.id).toLowerCase()) if (c === word[i]) i++;
  return i === word.length;
});
const presetMember = (n, preset) => preset === "full" || n.domain === preset;
const filtered = (scene, query, sector, domain, preset) => scene.nodes.filter(n =>
  matches(n,query) && (!sector || n.sector === sector) && (!domain || n.domain === domain) && presetMember(n,preset)).sort(order);
function trace(pin, edges, incoming) {
  if (!pin) return {ids:[],links:new Set()};
  const seen = new Set([pin]), ids = [], links = new Set();
  let level = [pin];
  while (level.length) {
    const discovered = new Set();
    for (const e of edges) {
      const [from,to] = incoming ? [e.target,e.source] : [e.source,e.target];
      if (level.includes(from) && !seen.has(to)) { discovered.add(to); links.add(e.id); }
    }
    level = [...discovered].sort(ascii);
    for (const id of level) { seen.add(id); ids.push(id); }
  }
  return {ids,links};
}
const current = (row, now, field = "freshness") =>
  row[field] === "current" && Date.parse(row.stale_after_utc) > now;
const active = n => Math.max(n.active_count,n.depth) > 0 || ["mid","high"].includes(n.load);
const spot = (s,now) => [...new Set(s.alerts.filter(r => current(r,now)).map(r => r.node_id))].sort(ascii);
const candidates = (scene, nodes, now) => {
  const ids = nodes.map(n => n.id).sort(ascii), allowed = new Set(ids);
  return [...new Set([...spot(scene,now), ...nodes.filter(n => current(n,now) && active(n)).map(n => n.id).sort(ascii),
    scene.root_id, ...ids.filter(id => id.endsWith("-lead") || id.endsWith("-gateway")), ...ids])].filter(id => allowed.has(id));
};
const eligibleEdge = (e, now) => current(e,now,"evidence") &&
  e.packet_eligible && e.rate_per_minute > 0 && ["dispatch","data"].includes(e.kind);
function allocation(rows, cap, count) {
  const result = [];
  const available = rows.map(row => [row,count(row)]);
  for (let i = 0; result.length < cap; i++) {
    const before = result.length;
    for (const [row,limit] of available) {
      if (i < limit) result.push([row,i]);
      if (result.length === cap) break;
    }
    if (before === result.length) break;
  }
  return result;
}
const sparks = (nodes, now) => allocation([...nodes].sort((a,b) => ascii(a.id,b.id)), C.limits.spark_cap,
  n => current(n,now) && ["provider","worker"].includes(n.kind) ?
    Math.max(0,Math.min(C.limits.per_node_spark_cap,n.active_count > n.depth ? n.active_count : n.depth)) : 0);
class Arrivals {
  constructor() { this.baseline = new Map(); this.seen = new Map(); this.key = ""; }
  sample(scene, now, wall) {
    const key = scene.profile + ":" + scene.coverage;
    if (key !== this.key) this.baseline.clear();
    this.key = key;
    for (const [id,end] of this.seen) if (now >= end) this.seen.delete(id);
    const events = [];
    for (const n of scene.nodes) {
      if (!current(n,now)) { this.baseline.delete(n.id); continue; }
      const old = this.baseline.get(n.id);
      const delta = old && current(old,now) && n.activity_epoch >= 0 && n.activity_epoch === old.activity_epoch &&
        n.observed_utc > old.observed_utc && n.active_count >= 0 && old.active_count >= 0 ? n.active_count-old.active_count : 0;
      if (!old || n.observed_utc >= old.observed_utc) this.baseline.set(n.id,n);
      const id = [scene.profile,n.id,n.observed_utc,n.activity_epoch].join("|");
      if (!this.seen.has(id) && Math.max(n.arrival_count,delta) > 0) {
        this.seen.set(id,clock(n.stale_after_utc));
        events.push({id:n.id,start:wall,end:wall+1500,strength:80+Math.min(20,Math.max(n.arrival_count,delta))});
      }
    }
    return events.slice(0,3);
  }
}
class Flashes {
  constructor() { this.beats = []; }
  claim(at, urgent = false) {
    this.beats = this.beats.filter(time => time > at-1000);
    const beats = [...this.beats,at,...(urgent ? [at+1000] : [])].sort((a,b) => a-b);
    if (beats.some((time,i) => i >= 3 && time-beats[i-3] < 1000)) return false;
    this.beats = beats;
    return true;
  }
}
class Tour {
  constructor() { this.state = "manual"; this.start = -Infinity; this.index = 0; this.list = []; this.enabled = true; }
  yield(at) { this.state = "manual"; this.start = at; this.target = null; }
  tick(at, moving, ids) {
    if (!this.enabled || !moving) {
      this.state = this.enabled ? "paused" : "disabled"; this.start = at; this.target = null; return this.state;
    }
    if (!same(ids,this.list)) { this.list = ids; this.index = 0; }
    if (this.state === "paused" || this.state === "disabled") this.yield(at);
    if (this.state === "manual" && at-this.start >= C.limits.idle_resume_ms) {
      this.state = "orbit"; this.start = at;
    } else if (this.state === "orbit" && this.list.length && at-this.start >= C.limits.tour_orbit_ms) {
      this.state = "fly"; this.start += C.limits.tour_orbit_ms;
      this.target = this.list[this.index++ % this.list.length];
    } else if (this.state === "fly" && (!this.list.includes(this.target) || at-this.start >= C.limits.tour_fly_ms)) {
      this.state = "orbit"; this.start = Math.min(at,this.start+C.limits.tour_fly_ms); this.target = null;
    }
    return this.state;
  }
}

function hash32(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clampVal = (n, a, b) => Math.min(b, Math.max(a, n));
const smooth01 = x => { const t = clampVal(x, 0, 1); return t * t * (3 - 2 * t); };

function arc(a, b, edgeId) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz) || 1;
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, mz = (a[2] + b[2]) / 2;
  const ml = Math.hypot(mx, my, mz);
  const ox = ml > 1 ? mx / ml : 0, oy = ml > 1 ? my / ml : 1, oz = ml > 1 ? mz / ml : 0;
  const cx0 = oy * dz - oz * dy, cy0 = oz * dx - ox * dz, cz0 = ox * dy - oy * dx;
  const cl = Math.hypot(cx0, cy0, cz0);
  const sgn = (hash32(edgeId) & 1) ? 1 : -1;
  const sx = cl > 1e-5 ? (cx0 / cl) * sgn : sgn;
  const sy = cl > 1e-5 ? (cy0 / cl) * sgn : 0;
  const sz = cl > 1e-5 ? (cz0 / cl) * sgn : 0;
  return [
    mx + ox * 0.18 * len + sx * 0.06 * len,
    my + oy * 0.18 * len + sy * 0.06 * len,
    mz + oz * 0.18 * len + sz * 0.06 * len
  ];
}
const bezier2 = (a, c, b, t) => {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
};
const bezier2Tan = (a, c, b, t) => {
  const u = 1 - t;
  return [2 * u * (c[0] - a[0]) + 2 * t * (b[0] - c[0]), 2 * u * (c[1] - a[1]) + 2 * t * (b[1] - c[1])];
};

function pipeline(scene, now) {
  if (!scene) return {ingest:null, route:null, run:null, verify:null, ship:null, latest:null};
  const qRows = scene.queue.filter(r => current(r, now) && r.depth >= 0);
  const ingest = qRows.length ? qRows.reduce((s, r) => s + r.depth, 0) : null;
  const dEdges = scene.edges.filter(e => e.kind === "dispatch" && eligibleEdge(e, now));
  const route = dEdges.length ? dEdges.reduce((s, e) => s + e.rate_per_minute, 0) :
    (scene.coverage === "available" ? 0 : null);
  const wRows = scene.workers.filter(r => current(r, now) && r.active_count >= 0);
  const run = wRows.length ? wRows.reduce((s, r) => s + r.active_count, 0) : null;
  const vRow = scene.verification.find(r => current(r, now) && r.passed >= 0 && r.total >= 0);
  const verify = vRow ? vRow.passed + "/" + vRow.total : null;
  const ship = scene.session_log.length ?
    scene.session_log.filter(r => r.outcome === "completed").length :
    (scene.coverage === "available" ? 0 : null);
  let latest = null;
  for (const row of scene.session_log) {
    if (!latest || row.observed_utc > latest.utc || (row.observed_utc === latest.utc && row.id > latest.id)) {
      latest = {id:row.id, nodeId:row.node_id, outcome:row.outcome, utc:row.observed_utc};
    }
  }
  return {ingest, route, run, verify, ship, latest};
}

const mixPoint = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const offsetPoint = (a, b, scale) => a.map((v, i) => v + b[i] * scale);
function sphereDirection(random) {
  const y = 2 * random() - 1, a = random() * 2 * Math.PI, r = Math.sqrt(1 - y * y);
  return [r * Math.cos(a), y, r * Math.sin(a)];
}

const DEEP_SPACE = [
  {kind:"black-hole", name:"distant-black-hole", distance:1920, radius:35, color:0x7896a7, rim:0x68667e, tilt:0.54},
  {kind:"galaxy", distance:1820, color:0x8b839d, tilt:0.45},
  {kind:"nebula", distance:1990, color:0x746478, tilt:0.42},
  {kind:"planet", distance:1860, radius:37, color:0x798fa5, tilt:0.42},
  {kind:"planet", distance:2090, radius:32, color:0xa18d7b, tilt:-0.54},
  {kind:"planet", distance:1910, radius:41, color:0x788d91, tilt:0.67},
  {kind:"nebula", distance:1860, color:0x4d6a80, tilt:-0.52},
  {kind:"galaxy", distance:1720, color:0x7c91a4, tilt:-0.33},
  {kind:"galaxy", distance:1940, color:0xa18b85, tilt:0.55},
  {kind:"black-hole", name:"hero-black-hole", distance:1580, radius:55, color:0xad8054, rim:0x63617f, tilt:-0.34},
  {kind:"nebula", distance:2040, color:0x6e5c60, tilt:-0.18},
  {kind:"planet", distance:2160, radius:34, color:0x938da6, tilt:-0.32}
].map((landmark, i, all) => {
  // Equal-area latitude bands and golden-angle steps spread the anchors over the sphere.
  const y = 1 - 2 * (i + 0.5) / all.length;
  const azimuth = i * Math.PI * (3 - Math.sqrt(5)) + 0.96;
  const radius = Math.sqrt(1 - y * y);
  return {...landmark, direction:[radius * Math.cos(azimuth), y, radius * Math.sin(azimuth)]};
});

const FEED_KEYS = ["quotas", "workers", "swarm", "defense", "slo"];
const SWARM_POOLS = {relay:"Relay", compute:"Worker pool", channels:"Channels", storage:"Durable storage"};
const SWARM_SLOTS = {workers:"Worker pods", skills:"Skills", plugins:"Plugins", relays:"Relay workers"};
const SWARM_SLO = {gateway:"Gateway", consensus:"Consensus", relay:"Relay", heartbeat:"Heartbeat"};
const jsonObject = value => value != null && typeof value === "object" && !Array.isArray(value);
const finiteRange = (value, max) => Number.isFinite(value) && value >= 0 && value <= max;
const rowKey = (row, fallback) => row.pool_id ?? row.lane_id ?? row.id ?? fallback;
function normalizeTelemetry(key, payload) {
  if (key === "defense") {
    const items = Array.isArray(payload) ? payload : payload?.intercepts;
    if (!Array.isArray(items)) return null;
    const rows = items.slice(-24).filter(jsonObject).flatMap(row => {
      const timestamp = row.timestamp ?? row.observed_utc, count = row.neutralized ?? row.count;
      if (typeof timestamp !== "string" || timestamp.length > 40 ||
          !Number.isFinite(Date.parse(timestamp)) || !Number.isSafeInteger(count) || !finiteRange(count, 10000)) return [];
      const text = (value, fallback) => typeof value === "string" && /^[a-z\d .,_:+/()-]{1,64}$/i.test(value) &&
        window.SwarmManifest.safe(value) ? value : fallback;
      const shield = text(row.shield ?? row.shield_node, "Gateway");
      const publicShields = C.swarmView.nodes.filter(n => n.ring === "perimeter");
      const displayShield =
        publicShields.find(n => [n.id, n.label, n.short_label].includes(shield))?.label ?? "Swarm Gateway";
      const vector = text(row.vector, "Unspecified");
      const displayVector = !/^(?:[\d+. ,/-]+|Multi-vector|Ingress|Egress|Inbound|Outbound|Unspecified)$/i.test(vector) ?
        "Unspecified" : vector;
      return [{timestamp:new Date(timestamp).toISOString(), count, shield:displayShield, vector:displayVector}];
    });
    return rows.length || items.length === 0 ? rows : null;
  }
  if (!jsonObject(payload) && !Array.isArray(payload)) return null;
  const source = payload.rows ?? payload.pools ?? payload.slots ?? payload.checks ?? payload;
  const pairs = Array.isArray(source) ? source.filter(jsonObject).map(row => [rowKey(row), row]) :
    Object.entries(source ?? {}).slice(0, 64);
  if (key === "swarm") {
    const history = payload.throughput ?? payload.samples;
    const samples = Array.isArray(history) ? history.slice(-36).filter(n => finiteRange(n, 1000000000)) : [];
    const capacity = normalizeTelemetry("quotas", payload.capacity ?? payload.pools);
    const slots = normalizeTelemetry("workers", payload.workers ?? payload.slots);
    return samples.length || capacity || slots ? {samples, capacity, slots} : null;
  }
  const limits = key === "quotas" ? SWARM_POOLS : key === "workers" ? SWARM_SLOTS : SWARM_SLO;
  const cleaned = {};
  for (const [alias, row] of pairs.slice(0, 64)) {
    if (!Object.hasOwn(limits, alias)) continue;
    if (key === "slo") {
      const raw = typeof row === "string" ? row : row?.status ?? row?.state;
      const status = typeof raw === "string" ? raw.toLowerCase() : "";
      if (["ok","green","pass","healthy","fresh","ready","warn","amber","degraded","stale",
           "red","fail","failed","blocked","crit","unproven","unknown"].includes(status)) cleaned[alias] = status;
    } else if (key === "quotas") {
      const remaining = typeof row === "number" ? row : row?.remaining_pct ?? row?.remaining;
      const velocity = row?.tokens_per_minute ?? row?.velocity;
      if (finiteRange(remaining, 100)) cleaned[alias] = {
        remaining, velocity:finiteRange(velocity, 1000000000) ? velocity : null
      };
    } else {
      const active = typeof row === "number" ? row : row?.active_count ?? row?.active;
      const capacity = row?.capacity ?? row?.slots;
      if (Number.isSafeInteger(active) && finiteRange(active, 10000)) cleaned[alias] = {
        active, capacity:Number.isSafeInteger(capacity) && capacity > 0 && capacity <= 10000 ? capacity : null
      };
    }
  }
  return Object.keys(cleaned).length ? cleaned : null;
}

class TopologyTelemetry {
  constructor(profile, update, activity) {
    this.profile = profile;
    this.update = update;
    this.activity = activity;
    this.plugin = new Map();
  }
  get(key) {
    const profile = this.profile();
    const live = this.plugin.get(profile);
    if (profile === "the-swarm" && key === "quotas" && !live?.quotas) return live?.swarm?.capacity ?? null;
    if (profile === "the-swarm" && key === "workers" && !live?.workers) return live?.swarm?.slots ?? null;
    return live?.[key] ?? null;
  }
  status() {
    return Object.fromEntries(FEED_KEYS.map(key => [key, this.get(key) === null ? "demo" : "live"]));
  }
  pushTelemetry(key, payload, profile = this.profile()) {
    if (!FEED_KEYS.includes(key) || !C.profiles.includes(profile)) return false;
    const data = normalizeTelemetry(key, payload);
    if (data === null) return false;
    const current = this.plugin.get(profile) ?? {};
    current[key] = data;
    this.plugin.set(profile, current);
    this.update();
    return true;
  }
  push(event) {
    if (!jsonObject(event) || (event.profile && !C.profiles.includes(event.profile))) return false;
    const profile = event.profile ?? this.profile();
    if (event.subsystem) return this.pushTelemetry(event.subsystem, event.payload, profile);
    if (jsonObject(event.telemetry)) {
      let accepted = false;
      for (const key of FEED_KEYS) if (Object.hasOwn(event.telemetry, key))
        accepted = this.pushTelemetry(key, event.telemetry[key], profile) || accepted;
      return accepted;
    }
    return profile === this.profile() && this.activity(event);
  }
  disconnect() { this.plugin.clear(); this.update(); }
}

const pointDistance = (a, b) => Math.hypot(...offsetPoint(a, b, -1));
const unit = v => {
  const length = Math.hypot(...v);
  return v.map(n => n / length);
};
const cross = ([ax, ay, az], [bx, by, bz]) => [ay*bz - az*by, az*bx - ax*bz, ax*by - ay*bx];

function transverseFrame(axis) {
  const right = unit(cross(axis, Math.abs(axis[1]) < 0.9 ? [0,1,0] : [1,0,0]));
  return [right, cross(axis, right)];
}

function approachPosition(i, t) {
  const center = mixPoint(i.start, i.hit, smooth01(t));
  const swell = Math.sin(Math.PI * t);
  const sweep = i.phase + t * (i.alpha ? 5 : 9);
  return offsetPoint(offsetPoint(center, i.right, swell * i.weave * Math.sin(sweep)),
    i.up, swell * i.weave * 0.58 * Math.cos(sweep * 1.14));
}

const SHIELD_RANGE = 165, SHIELD_FADE_MS = 1000;
function shieldStrength(i) {
  const proximity = smooth01((SHIELD_RANGE - pointDistance(i.target, i.position)) / (SHIELD_RANGE - 32));
  return proximity * (1 - smooth01(i.after / SHIELD_FADE_MS));
}

function lightningPaths(origin, target, seed, age, forks = 2) {
  const delta = offsetPoint(target, origin, -1), length = Math.hypot(...delta);
  if (length < 0.1) return [];
  const rng = mulberry32(seed ^ Math.imul(Math.floor(age / 42), 0x9e3779b1));
  const [right, up] = transverseFrame(unit(delta));
  const width = Math.min(30, length * 0.14);
  const jagged = (a, b, steps, spread) => {
    const points = [a];
    for (let step = 1; step < steps; step++) {
      const t = step / steps, envelope = Math.sin(Math.PI * t);
      const swing = spread * envelope * (0.45 + 0.55 * rng()) * (step % 2 ? 1 : -1);
      const p = mixPoint(a, b, t);
      points.push(offsetPoint(offsetPoint(p, right, swing), up, spread * envelope * (rng() - 0.5)));
    }
    points.push(b);
    return points;
  };
  const trunk = jagged(origin, target, 9, width);
  const paths = [trunk];
  for (let n = 0; n < forks; n++) {
    const index = 3 + 3 * n;
    const tip = offsetPoint(mixPoint(origin, target, (index + 1.6) / 9), n % 2 ? up : right, width * 1.75);
    paths.push(jagged(trunk[index], tip, 3, width * 0.36));
  }
  return paths;
}

class DefenseDrill {
  constructor(random = Math.random) {
    this.random = random;
    this.wave = null;
    this.next = null;
    this.history = [];
  }
  clear() { this.wave = this.next = null; }
  start(mode, at, scene, g) {
    if (this.wave || !["single", "raid"].includes(mode)) return false;
    const range = (a, b) => a + this.random() * (b - a);
    const root = g.points.get(scene.root_id);
    const gates = scene.nodes.filter(n => n.ring === "perimeter" ||
      n.id.includes("gateway") || ["gateway-ice", "boundary-crimson"].includes(n.color_role));
    const targets = gates.length ? gates : scene.nodes.filter(n => n.id !== scene.root_id);
    const defenses = scene.nodes.filter(n => ["governance", "perimeter", "relay"].includes(n.ring));
    const count = mode === "raid" ? Math.floor(range(12, 17)) : 1;
    const packs = Array.from({length:Math.ceil(count / 4)}, () => sphereDirection(this.random));
    const intruders = Array.from({length:count}, (_, index) => {
      const pack = packs[Math.floor(index / 4)];
      const direction = mode === "single" ? pack : unit(offsetPoint(pack, sphereDirection(this.random), range(0.07, 0.28)));
      const [right, up] = transverseFrame(direction);
      const alpha = mode === "single" || index % 4 === 0;
      const shield = [...targets].sort((a,b) => {
        const alignment = n => g.points.get(n.id).reduce((sum, v, i) => sum + v * direction[i], 0);
        return alignment(b) - alignment(a);
      })[0];
      const target = g.points.get(shield.id);
      const nearest = [...defenses].filter(n => n.id !== shield.id).sort((a,b) => {
        const distance = n => Math.hypot(...offsetPoint(g.points.get(n.id), target, -1));
        return distance(a) - distance(b);
      }).slice(0, 2);
      const governance = nearest.find(n => n.ring === "governance") ??
        defenses.find(n => n.ring === "governance" && n.id !== shield.id);
      const impact = alpha ? range(2150, 2650) : range(1710, 2320);
      return {
        direction, right, up, alpha, scale:alpha ? range(1.15, 1.48) : range(0.58, 0.92),
        phase:range(0, 2 * Math.PI), weave:range(32, 84), seed:Math.floor(range(0, 0xffffffff)),
        shield:shield.label, targetId:shield.id, target, start:offsetPoint(target, direction, range(350, 490)),
        hit:offsetPoint(target, direction, 32), impact,
        emitter:g.points.get((governance ?? nearest[0])?.id) ?? root,
        shards:Array.from({length:Math.floor(range(24, 41))}, () =>
          [sphereDirection(this.random), range(60, 195), range(1.2, 4.8), this.random()])
      };
    });
    this.wave = {mode, at, intruders, impact:Math.max(...intruders.map(i => i.impact)), logged:false};
    return true;
  }
  tick(at, enabled, ambient, scene, g) {
    if (!enabled) { this.clear(); return false; }
    if (!ambient) this.next = null;
    else if (this.next === null) this.next = at + 600000 + this.random() * 300000;
    if (!this.wave && this.next !== null && at >= this.next) {
      this.next = null;
      this.start(this.random() < 0.65 ? "single" : "raid", at, scene, g);
    }
    const wave = this.wave;
    if (!wave) return false;
    const age = at - wave.at;
    let completed = false;
    if (!wave.logged && age >= wave.impact) {
      wave.logged = completed = true;
      this.history = [{
        timestamp:new Date().toISOString(), count:wave.intruders.length, mode:wave.mode,
        shield:[...new Set(wave.intruders.map(i => i.shield))].join(", "),
        vector:wave.mode === "single" ? wave.intruders[0].direction.map(n => n.toFixed(2)).join(" / ") : "Multi-vector",
        profile:scene.profile
      }, ...this.history].slice(0, 24);
    }
    if (age >= wave.impact + 2600) this.wave = null;
    return completed;
  }
  sample(at) {
    if (!this.wave) return [];
    const age = at - this.wave.at;
    return this.wave.intruders.map(i => {
      const t = clampVal(age / i.impact, 0, 1), after = age - i.impact;
      const position = approachPosition(i, t);
      const drift = offsetPoint(approachPosition(i, Math.min(1, t + 0.002)), position, -1);
      const heading = unit(offsetPoint(i.direction.map(n => -n), drift, 0.72));
      return {...i, age, position, heading, after};
    });
  }
}


function defensePrimitives(intruders, put) {
  const cyan = [0.08,0.72,1], violet = [0.36,0.09,1], white = [0.75,1.1,1.6];
  const alloy = [0.028,0.030,0.052], edge = [0.075,0.052,0.086], wake = [0.42,0.009,0.052];
  const globe = (key, p, axis, radius, color, light) => put(key, p, axis, [radius,radius,radius], color, light);
  const line = (key, a, b, width, color, light) => {
    const axis = offsetPoint(b, a, -1), length = Math.hypot(...axis);
    if (length > 0.01) put(key, mixPoint(a, b, 0.5), axis, [width,length,width], color, light);
  };
  const arc = (a, b, i, gain, chain = false) => {
    lightningPaths(a, b, i.seed, i.age, chain ? 1 : 2).forEach((path, fork) => {
      const width = fork ? 0.46 : 1.18;
      const intensity = gain * (fork ? 0.54 : 1);
      for (let n = 1; n < path.length; n++) {
        line("bolt-glow", path[n-1], path[n], width * 2.9, fork || chain ? violet : cyan, intensity * 0.34);
        line(chain ? "chain" : "bolt", path[n-1], path[n], width, fork ? cyan : white, intensity);
      }
    });
  };
  const shields = new Map();
  for (const i of intruders) {
    const {position, heading, target, direction, age, after, scale} = i;
    const strength = shieldStrength(i);
    if (strength > 0 && strength > (shields.get(i.targetId)?.strength ?? 0)) {
      shields.set(i.targetId, {intruder:i, strength});
    }
    if (after < 0) {
      const up = unit(cross(heading, i.right)), side = cross(up, heading);
      const place = (forward, lateral, lift) => offsetPoint(
        offsetPoint(offsetPoint(position, heading, forward * scale), side, lateral * scale), up, lift * scale);
      const armor = (key, forward, r, length, color) =>
        put(key, place(forward, 0, 0), heading, [r*scale, length*scale, r*0.72*scale], color, 1);

      armor("core", -7, 10.6, 11.7, alloy);
      armor("armor", 4, 8.3, 7.0, edge);
      armor("armor", 11, 5.5, 5.5, alloy);
      for (let spine = 0; spine < 3; spine++) {
        const back = -12 + 6 * spine;
        line("limb", place(back, 0, 4), place(back - 6, 0, 15 - 2 * spine), 2.2 * scale, edge, 1);
      }

      for (const sign of [-1, 1]) {
        for (let leg = 0; leg < 4; leg++) {
          const f = 9 - 6.2 * leg;
          const gait = age * 0.011 + i.phase + leg * 1.45 + sign;
          const joint = place(f + 4 * Math.sin(gait), sign * (14 + leg), 5 + 3.4 * Math.cos(gait));
          const ankle = place(f - 8 + 6 * Math.sin(gait - 0.8), sign * (21 + leg), -4 + 4.2 * Math.cos(gait - 1));
          const claw = place(f - 14 + 6 * Math.sin(gait - 1.2), sign * (19 + leg), -7 + 4.2 * Math.cos(gait - 1.6));
          line("limb", place(f, sign * 5, 0), joint, 2.3 * scale, edge, 1);
          line("limb", joint, ankle, 1.8 * scale, alloy, 1);
          line("limb", ankle, claw, 1.2 * scale, edge, 1);
        }
        const optics = [1.32,0.019,0.055], amber = [1.22,0.43,0.02];
        const flicker = 0.86 + 0.14 * Math.sin(age * 0.023 + i.phase);
        globe("sensor", place(15, 2.7 * sign, 2.9), heading, 1.68 * scale, optics, flicker);
        globe("sensor", place(13.8, 5.2 * sign, 2), heading, 1.1 * scale, i.alpha ? amber : optics, 0.92);
        globe("sensor", place(15.4, 1.7 * sign, 0.8), heading, 0.78 * scale, amber, flicker);
      }
      for (let n = 0; n < 12; n++) {
        const wave = age * (0.005 + n * 0.00027) + i.phase + n * 1.7;
        const p = place(-19 - n * 4.6, (5 + n * 0.9) * Math.sin(wave), 9 * Math.cos(wave * 0.83));
        const heat = (1 - n / 12) * (0.38 + 0.21 * Math.sin(wave * 2.3));
        put("flash", p, heading, [scale, (2.3 + n * 0.22) * scale, scale], wake, heat);
      }
      const glitch = 0.19 + 0.18 * Math.max(0, Math.sin(age * 0.047 + i.phase));
      for (let n = 0; n < 3; n++) {
        const phase = i.phase + n * 2.1 + age * 0.009;
        const p = place(3 - n * 7, 24 * Math.sin(phase), 13 * Math.cos(phase));
        line("bolt-glow", p, offsetPoint(p, heading, -7 * scale), 0.9 * scale, wake, glitch);
      }
      if (strength > 0) {
        const gain = strength * (0.58 + 0.42 * Math.sin(age * 0.036 + i.phase) ** 2);
        arc(target, position, i, gain);
        if (gain > 0.48) arc(i.emitter, position, i, gain * 0.66);
      }
    } else if (after < 2350) {
      const seconds = after / 1000, life = Math.max(0, 1 - after / 1900);
      i.shards.forEach(([axis, speed, size, hue], index) => {
        const p = offsetPoint(i.hit, axis, speed * (1 - Math.exp(-2 * seconds)));
        const tint = hue < 0.42 ? cyan : hue < 0.64 ? violet : hue < 0.9 ? [1,0.23,0.035] : white;
        if (life > 0) put("shard", p, axis, [size * life, size * (2 + life), size * life], tint, life);
        if (index < 8 && after < 560) {
          const glow = (1 - after / 560) * (0.55 + 0.35 * Math.sin(after * 0.05 + hue * 14));
          const elbow = offsetPoint(p, i.up, size * 3);
          line("bolt", p, elbow, 0.6, white, glow);
          line("bolt", elbow, offsetPoint(p, axis, size * 6), 0.45, cyan, glow);
        }
        if (index < 8 && after > 180) {
          const fade = (2350 - after) / 2350 * (0.48 + 0.2 * Math.sin(seconds * 16 + hue * 14));
          globe("flash", offsetPoint(p, axis, 8 * seconds), axis, size * 0.62, [1,0.17,0.03], fade);
        }
      });
      if (after < 850) {
        globe("ring", i.hit, direction, 7 + seconds * 124, cyan, 1 - after / 850);
        globe("ring", i.hit, i.up, 5 + seconds * 99, violet, 0.66 * (1 - after / 850));
      }
      if (after < 170) {
        const radius = 4 + 12 * Math.sin(Math.PI * after / 170);
        globe("flash", i.hit, direction, radius, white, 1.35 * (1 - after / 170));
      }
    }
  }
  for (const {intruder:i, strength} of shields.values()) {
    const {target, direction, right, up, after, age} = i;
    const pulse = strength * (0.55 + 0.45 * Math.sin(age * 0.018 + i.phase) ** 2);
    const cap = offsetPoint(target, direction, 34);
    globe("hex", cap, direction, 10.5, cyan, pulse);
    for (let n = 0; n < 6; n++) {
      const ang = (n + 0.5) * Math.PI / 3;
      const rim = offsetPoint(offsetPoint(direction, right, 0.48 * Math.cos(ang)), up, 0.48 * Math.sin(ang));
      const normal = unit(rim);
      globe("hex", offsetPoint(target, normal, 34), normal, 10, n % 2 ? violet : cyan, pulse * 0.72);
    }
    const ripple = after >= 0 ? clampVal(after / 630, 0, 1) : (age / 430 + i.phase) % 1;
    globe("hex", offsetPoint(target, direction, 33 - ripple * 10), direction,
      9 + ripple * 36, violet, strength * (1 - ripple) * 0.74);
    globe("ring", offsetPoint(target, direction, 20), direction, 29, cyan, pulse * 0.42);
  }
  for (const i of intruders) {
    if (i.after < 0 || i.after >= 260) continue;
    let peer = null, nearest = 185;
    for (const candidate of intruders) {
      if (candidate.after >= 0) continue;
      const distance = pointDistance(i.hit, candidate.position);
      if (distance >= nearest) continue;
      peer = candidate;
      nearest = distance;
    }
    if (peer) arc(i.hit, peer.position, i, (1 - i.after / 260) * 0.9, true);
  }
}

class DemoFlow {
  constructor(seed = 0x4E373435) {
    this.seed = seed >>> 0;
    this.rng = mulberry32(this.seed);
    this.enabled = true;
    this.held = false;
    this.lastAt = 0;
    this.hops = [];
    this.pulses = [];
    this.rippleList = [];
    this.stageQueue = [];
    this.nextAmbient = -Infinity;
    this.lastBurst = -Infinity;
    this.burstEnd = -Infinity;
  }
  get mode() {
    if (!this.enabled) return "LIVE_ONLY";
    if (this.held) return "HELD";
    return this.lastAt < this.burstEnd ? "BURST" : "AMBIENT";
  }
  _clear() {
    this.hops = []; this.pulses = []; this.rippleList = []; this.stageQueue = [];
    this.burstEnd = -Infinity;
  }
  set(on) {
    const next = Boolean(on);
    if (this.enabled === next) return;
    this.enabled = next;
    if (!next) this._clear();
    else this.nextAmbient = -Infinity;
  }
  hold(flag) {
    const next = Boolean(flag);
    if (this.held === next) return;
    this.held = next;
    if (next) this._clear();
    else this.nextAmbient = -Infinity;
  }
  _wave(at, scene, visibleSet, seeds, maxDepth, maxFanout, maxHops, isBurst) {
    const bySource = new Map();
    for (const e of scene.edges) {
      if (e.kind === "blocked" || !visibleSet.has(e.source) || !visibleSet.has(e.target)) continue;
      if (!bySource.has(e.source)) bySource.set(e.source, []);
      bySource.get(e.source).push(e);
    }
    for (const list of bySource.values()) list.sort((a, b) => ascii(a.id, b.id));
    const added = [];
    const visited = new Set(seeds);
    const usedEdges = new Set();
    const queue = [];
    let maxEnd = at;
    for (const id of seeds) {
      if (!visibleSet.has(id)) continue;
      const end = at + 1500;
      this.pulses.push({id, start:at, end, peak:isBurst ? 0.85 : 0.5});
      this.rippleList.push({id, start:at, end});
      this.stageQueue.push({stage:"INGEST", nodeId:id, at});
      queue.push({id, depth:0, arriveAt:at});
      if (end > maxEnd) maxEnd = end;
    }
    while (queue.length && added.length < maxHops) {
      const cur = queue.shift();
      if (cur.depth >= maxDepth) continue;
      const candidatesOut = (bySource.get(cur.id) ?? []).filter(e => !usedEdges.has(e.id));
      if (!candidatesOut.length) continue;
      let chosenOut = candidatesOut;
      if (candidatesOut.length > maxFanout) {
        const startIdx = Math.floor(this.rng() * candidatesOut.length);
        chosenOut = [];
        for (let i = 0; i < maxFanout; i++) chosenOut.push(candidatesOut[(startIdx + i) % candidatesOut.length]);
        chosenOut.sort((a, b) => ascii(a.id, b.id));
      }
      for (const e of chosenOut) {
        if (added.length >= maxHops) break;
        usedEdges.add(e.id);
        const nextDepth = cur.depth + 1;
        const depart = cur.arriveAt + (cur.depth === 0 ? 0 : C.fx.demo_hop_ms);
        const arrive = depart + C.fx.demo_travel_ms;
        const edgeEnd = depart + 1050, nodeEnd = arrive + 1500;
        const hasFurther = nextDepth < maxDepth && (bySource.get(e.target)?.length ?? 0) > 0;
        const stage = !hasFurther || nextDepth >= 4 ? "SHIP" : ["INGEST","ROUTE","RUN","VERIFY","SHIP"][nextDepth];
        const hop = {edgeId:e.id, source:e.source, target:e.target, depth:nextDepth, depart, arrive, end:edgeEnd};
        this.hops.push(hop); added.push(hop);
        this.pulses.push({id:e.target, start:arrive, end:nodeEnd, peak:isBurst ? 0.65 : 0.45});
        this.rippleList.push({id:e.target, start:arrive, end:nodeEnd});
        this.stageQueue.push({stage, nodeId:e.target, at:arrive});
        if (nodeEnd > maxEnd) maxEnd = nodeEnd;
        if (!visited.has(e.target) && nextDepth < maxDepth) {
          visited.add(e.target);
          queue.push({id:e.target, depth:nextDepth, arriveAt:arrive});
        }
      }
    }
    if (isBurst && added.length) this.burstEnd = Math.max(this.burstEnd, maxEnd);
    return added;
  }
  burst(at, scene, visibleIds = scene?.nodes.map(n => n.id) ?? []) {
    this.lastAt = at;
    if (!this.enabled || this.held || !scene) return [];
    if (at - this.lastBurst < C.fx.burst_cooldown_ms) return [];
    this.lastBurst = at;
    const visibleSet = new Set(visibleIds);
    const outDeg = new Map();
    for (const id of visibleSet) outDeg.set(id, 0);
    for (const e of scene.edges) {
      if (e.kind !== "blocked" && visibleSet.has(e.source) && visibleSet.has(e.target)) {
        outDeg.set(e.source, (outDeg.get(e.source) ?? 0) + 1);
      }
    }
    let seeds;
    if (visibleSet.has(scene.root_id) && (outDeg.get(scene.root_id) ?? 0) > 0) {
      seeds = [scene.root_id];
    } else {
      seeds = [...visibleSet].sort((a, b) => (outDeg.get(b) - outDeg.get(a)) || ascii(a, b)).slice(0, 3);
    }
    return this._wave(at, scene, visibleSet, seeds, C.fx.demo_depth, C.fx.demo_fanout, C.fx.demo_max_hops, true);
  }
  tick(at, scene, visibleIds = scene?.nodes.map(n => n.id) ?? []) {
    this.lastAt = at;
    if (!this.enabled || this.held || !scene) return;
    this.hops = this.hops.filter(h => at < h.end);
    this.pulses = this.pulses.filter(p => at < p.end);
    this.rippleList = this.rippleList.filter(r => at < r.end);
    this.stageQueue = this.stageQueue.filter(s => at - s.at < 6000);
    if (at >= this.nextAmbient && at >= this.burstEnd) {
      const visibleSet = new Set(visibleIds);
      const activeSources = new Set();
      for (const e of scene.edges) {
        if (e.kind !== "blocked" && visibleSet.has(e.source) && visibleSet.has(e.target)) activeSources.add(e.source);
      }
      const preferred = [...activeSources].filter(id => id === scene.root_id || id.endsWith("-lead") || id.endsWith("-gateway")).sort(ascii);
      const pool = preferred.length ? preferred : [...activeSources].sort(ascii);
      const fallbackPool = pool.length ? pool : [...visibleSet].sort(ascii);
      if (fallbackPool.length) {
        const pick = fallbackPool[Math.floor(this.rng() * fallbackPool.length)];
        this._wave(at, scene, visibleSet, [pick], 2, 2, 6, false);
      }
      const [lo, hi] = C.fx.demo_ambient_ms;
      this.nextAmbient = at + lo + Math.floor(this.rng() * (hi - lo));
    }
  }
  nodeEnergy(id, at = this.lastAt) {
    if (!this.enabled || this.held) return 0;
    let best = 0;
    for (const p of this.pulses) {
      if (p.id !== id || at < p.start || at >= p.end) continue;
      const dt = at - p.start;
      const env = dt < 300 ? (dt / 300) : (1 - (dt - 300) / 1200);
      best = Math.max(best, p.peak * env);
    }
    return clampVal(best, 0, 1);
  }
  edgeEnergy(id, at = this.lastAt) {
    if (!this.enabled || this.held) return 0;
    let best = 0;
    for (const h of this.hops) {
      if (h.edgeId !== id || at < h.depart || at >= h.end) continue;
      const dt = at - h.depart;
      const env = dt < 150 ? (dt / 150) : (1 - (dt - 150) / 900);
      best = Math.max(best, env);
    }
    return clampVal(best, 0, 1);
  }
  packets(at = this.lastAt) {
    if (!this.enabled || this.held) return [];
    const out = [];
    for (const h of this.hops) {
      if (at < h.depart || at > h.arrive) continue;
      out.push({edgeId:h.edgeId, source:h.source, target:h.target, t:(at - h.depart) / (h.arrive - h.depart)});
      if (out.length === C.fx.demo_packet_cap) break;
    }
    return out;
  }
  ripples(at = this.lastAt) {
    if (!this.enabled || this.held) return [];
    return this.rippleList.filter(r => at >= r.start && at < r.end).slice(-C.fx.ripple_cap);
  }
  drain(at = this.lastAt) {
    if (!this.enabled || this.held) return [];
    const due = [], keep = [];
    for (const item of this.stageQueue) {
      if (item.at <= at) due.push(item); else keep.push(item);
    }
    this.stageQueue = keep;
    return due.sort((a, b) => a.at - b.at || ascii(a.nodeId, b.nodeId));
  }
  activeCount(at = this.lastAt) {
    if (!this.enabled || this.held) return 0;
    return this.hops.filter(h => at >= h.depart && at < h.end).length +
           this.pulses.filter(p => at >= p.start && at < p.end).length;
  }
}

function labelItems(scene, g, nodes, screenOf, showNodes = true) {
  if (!showNodes) return [];
  const items = [];
  const bySector = new Map();
  for (const n of nodes) {
    if (!bySector.has(n.sector)) bySector.set(n.sector, []);
    bySector.get(n.sector).push(n);
  }
  const sectors = [...bySector.keys()].sort(ascii);
  sectors.forEach((sec, idx) => {
    const members = bySector.get(sec);
    let sx = 0, sy = 0, sz = 0;
    for (const m of members) {
      const p = g.points.get(m.id);
      sx += p[0]; sy += p[1]; sz += p[2];
    }
    sx /= members.length; sy /= members.length; sz /= members.length;
    if (Math.hypot(sx, sz) < 12) { sx = 45 * Math.cos(idx * 1.05); sz = 45 * Math.sin(idx * 1.05); }
    const anchor = [sx * 1.12, sy + 18, sz * 1.12];
    const proj = screenOf(anchor);
    if (!proj || proj[2] <= -1 || proj[2] >= 1) return;
    const prefix = String(idx + 1).padStart(2, "0");
    const text = prefix + " · " + sec.toUpperCase() + " · " + members.length;
    items.push({
      id:"sector:" + sec, sector:sec, kind:"sector", x:proj[0], y:proj[1], z:proj[2], depth:proj[3] ?? 0,
      world:anchor, indexText:prefix, text, dotColor:C.colors["provider-violet"]
    });
  });
  const fullOrder = [...scene.nodes].sort(order);
  const idxMap = new Map(fullOrder.map((n, i) => [n.id, String(i + 1).padStart(2, "0")]));
  for (const n of nodes) {
    const proj = screenOf(g.points.get(n.id));
    if (!proj || proj[2] <= -1 || proj[2] >= 1) continue;
    items.push({
      id:n.id, node:n, kind:"node", x:proj[0], y:proj[1], z:proj[2], depth:proj[3] ?? 0,
      indexText:idxMap.get(n.id) ?? "00", text:n.short_label.toUpperCase(),
      dotColor:C.colors[n.color_role]
    });
  }
  return items;
}

function labelPlan(items, state, size, zoom, reserved = [], prev = null) {
  const [width, height] = size;
  const alerts = new Set(spot(state.scene, state.now));
  const neighbors = new Set();
  if (state.selected) {
    for (const e of state.edges ?? state.scene.edges) {
      if (e.source === state.selected) neighbors.add(e.target);
      if (e.target === state.selected) neighbors.add(e.source);
    }
  }
  const maxTier = zoom > 1.15 ? 4 : 7;
  const budget = zoom > 1.15 ? C.fx.label_budget[0] : zoom > 0.7 ? C.fx.label_budget[1] : C.fx.label_budget[2];
  const tierOf = item => {
    if (item.id === state.selected || item.id === state.focus) return 0;
    if (item.id === state.hover) return 1;
    if (item.kind === "node" && alerts.has(item.id)) return 2;
    if (item.kind === "sector") return 3;
    if (item.kind === "node" && (item.id === state.scene.root_id || item.id.endsWith("-lead") || item.id.endsWith("-gateway"))) return 4;
    if (item.kind === "node" && neighbors.has(item.id)) return 5;
    if (item.kind === "node" && item.node && current(item.node, state.now) && pulse(item.node) > 50) return 6;
    return 7;
  };
  const candidatesList = items.map(it => ({...it, priority:tierOf(it)})).filter(it => it.priority <= maxTier);
  const depthMin = Math.min(...candidatesList.map(c => c.depth));
  const depthMax = Math.max(depthMin + 1, ...candidatesList.map(c => c.depth));
  candidatesList.sort((a, b) =>
    a.priority - b.priority ||
    ((prev?.has(a.id) ? 0 : 1) - (prev?.has(b.id) ? 0 : 1)) ||
    a.depth - b.depth ||
    ascii(a.id, b.id)
  );
  const placed = [], boxes = [];
  const fits = (l, t, r, b, gap = 6) => {
    if (l < 4 || t < 4 || r > width - 4 || b > height - 4) return false;
    for (const [rx0, ry0, rx1, ry1] of reserved) {
      if (l < rx1 && r > rx0 && t < ry1 && b > ry0) return false;
    }
    for (const [px0, py0, px1, py1] of boxes) {
      if (l - gap < px1 && r + gap > px0 && t - gap < py1 && b + gap > py0) return false;
    }
    return true;
  };
  for (const item of candidatesList) {
    if (placed.length >= budget) break;
    const isSector = item.kind === "sector";
    const h = isSector ? 18 : 17;
    const w = isSector ? Math.ceil(item.text.length * 6.5) + 20 : Math.ceil(item.text.length * 6.3) + 32;
    const cx = clampVal(item.x, 6 + w / 2, Math.max(6 + w / 2, width - 6 - w / 2));
    const cy = clampVal(item.y, 6 + h / 2, Math.max(6 + h / 2, height - 6 - h / 2));
    const offsets = isSector ? [
      [cx - w / 2, cy - h - 18], [cx - w / 2, cy + 16],
      [cx + 22, cy - h / 2], [cx - 22 - w, cy - h / 2],
      [cx + 22, cy - h - 16], [cx - 22 - w, cy - h - 16],
      [cx + 22, cy + 16], [cx - 22 - w, cy + 16],
      [cx - w / 2, cy - h - 36], [cx - w / 2, cy + 36]
    ] : item.priority === 0 ? [
      [item.x + 22, item.y - h - 10], [item.x - 22 - w, item.y - h - 10],
      [item.x + 22, item.y + 10], [item.x - 22 - w, item.y + 10],
      [cx + 24, cy - h / 2], [cx - 24 - w, cy - h / 2],
      [cx - w / 2, cy - h - 18], [cx - w / 2, cy + 18]
    ] : [
      [item.x + 20, item.y - h - 6],
      [item.x - 20 - w, item.y - h - 6],
      [item.x + 20, item.y + 6],
      [item.x - 20 - w, item.y + 6],
      [item.x - w / 2, item.y - h - 16],
      [item.x - w / 2, item.y + 14]
    ];
    let chosenBox = null;
    const previous = prev?.get(item.id);
    if (previous) {
      const l = item.x + previous[0], t = item.y + previous[1];
      if (fits(l, t, l + w, t + h, 3)) chosenBox = [l, t, l + w, t + h];
    }
    if (!chosenBox) {
      if (previous) {
        const distance = ([x,y]) => Math.hypot(x - item.x - previous[0], y - item.y - previous[1]);
        offsets.sort((a,b) => distance(a) - distance(b));
      }
      for (const [l, t] of offsets) {
        if (fits(l, t, l + w, t + h)) { chosenBox = [l, t, l + w, t + h]; break; }
      }
    }
    if (!chosenBox && (item.priority === 0 || isSector)) {
      for (let gy = 8; gy <= height - h - 8 && !chosenBox; gy += 26) {
        for (let gx = 8; gx <= width - w - 8 && !chosenBox; gx += 48) {
          if (fits(gx, gy, gx + w, gy + h)) chosenBox = [gx, gy, gx + w, gy + h];
        }
      }
    }
    if (!chosenBox) continue;
    boxes.push(chosenBox);
    const liveHealth = item.node && current(item.node, state.now) ? item.node.status : U;
    const dotColor = liveHealth === "crit" ? "#ff5771" : liveHealth === "warn" ? "#ffad49" : item.dotColor;
    const depthNorm = clampVal((item.depth - depthMin) / (depthMax - depthMin), 0, 1);
    placed.push({
      id:item.id, kind:item.kind, x:chosenBox[0], y:chosenBox[1], w, h, box:chosenBox,
      world:item.world, offset:[chosenBox[0] - item.x, chosenBox[1] - item.y],
      indexText:item.indexText, text:item.text,
      dotColor, priority:item.priority, depthNorm,
      active:item.id === state.selected || item.id === state.focus,
      hovered:item.id === state.hover
    });
  }
  return placed;
}

const Drawing = (() => {
  const svg = (tag, attrs = {}) => {
    const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attrs)) e.setAttribute(key, String(value));
    return e;
  };
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const fullBox = (g, ids, border = 56) => {
    const coords = ids.map(id => project(g.points.get(id)));
    if (!coords.length) return [-360, -360, 720, 720];
    const min = i => Math.min(...coords.map(p => p[i])) - border;
    const max = i => Math.max(...coords.map(p => p[i])) + border;
    return [min(0), min(1), max(0) - min(0), max(1) - min(1)];
  };

  function bracketPaths(cx, cy, s, leg, attrs) {
    const d = [
      `M${cx - s},${cy - s + leg} L${cx - s},${cy - s} L${cx - s + leg},${cy - s}`,
      `M${cx + s - leg},${cy - s} L${cx + s},${cy - s} L${cx + s},${cy - s + leg}`,
      `M${cx + s},${cy + s - leg} L${cx + s},${cy + s} L${cx + s - leg},${cy + s}`,
      `M${cx - s + leg},${cy + s} L${cx - s},${cy + s} L${cx - s},${cy + s - leg}`
    ].join(" ");
    return svg("path", {d, fill:"none", ...attrs});
  }

  function createOverlay(layer) {
    const chipsLayer = svg("g"), reticleLayer = svg("g");
    layer.replaceChildren(chipsLayer, reticleLayer);

    let chipNodes = new Map(), lastPlanAt = -Infinity, lastDrawAt = null, lastKey = "";
    let lockId = null, lockAt = 0, chipRects = [];

    function makeChip(item) {
      const el = svg("g", {"data-id":item.id});
      if (item.kind === "sector") {
        el.append(svg("rect", {x:0, y:0, width:item.w, height:item.h, rx:1.5, class:"sector-plate"}));
        el.append(svg("path", {
          d:`M0,4 L0,0 L4,0 M${item.w - 4},0 L${item.w},0 L${item.w},4 M0,${item.h - 4} L0,${item.h} L4,${item.h} M${item.w - 4},${item.h} L${item.w},${item.h} L${item.w},${item.h - 4}`,
          fill:"none", stroke:"#6e3bff", "stroke-width":0.9, "stroke-opacity":0.65
        }));
        el.append(svg("circle", {cx:8, cy:item.h / 2, r:2, fill:"#6e3bff"}));
        const title = svg("text", {x:15, y:12.5, class:"sector-txt"});
        title.textContent = item.text;
        el.append(title);
        return {el};
      }
      const suffix = item.active ? " is-active" : item.hovered ? " is-hover" : "";
      const tether = svg("path", {class:"chip-tether" + suffix});
      const anchor = svg("circle", {r:1.6, fill:item.dotColor, opacity:0.8});
      const body = svg("g");
      if (item.active || item.hovered) {
        body.append(svg("rect", {x:-1, y:-1, width:item.w + 2, height:item.h + 2, rx:2, class:"chip-glow"}));
      }
      body.append(svg("rect", {x:0, y:0, width:item.w, height:item.h, rx:1.5, class:"chip-plate" + suffix}));
      body.append(svg("line", {x1:0, y1:item.h - 0.5, x2:item.w, y2:item.h - 0.5, class:"chip-rail" + suffix}));
      body.append(svg("rect", {x:0, y:2, width:1.5, height:item.h - 4, fill:item.dotColor, opacity:0.85}));
      const index = svg("text", {x:5, y:12, class:"chip-idx"});
      index.textContent = item.indexText;
      const dot = svg("circle", {cx:21, cy:8.5, r:1.8, fill:item.dotColor});
      const title = svg("text", {x:27, y:12, class:"chip-txt" + (item.active ? " is-active" : "")});
      title.textContent = item.text;
      body.append(index, dot, title);
      el.append(tether, anchor, body);
      return {el, tether, anchor, body};
    }

    function syncChips(planned) {
      const next = new Map();
      for (const item of planned) {
        const prior = chipNodes.get(item.id);
        const appearance = [item.text, item.indexText, item.dotColor, item.active, item.hovered].join("|");
        const entry = prior?.appearance === appearance ? prior : {...prior, ...makeChip(item), appearance};
        const depth = item.depthNorm;
        entry.item = item;
        entry.opacityGoal = (item.active || item.hovered) ? 1 :
          item.kind === "sector" ? clamp(0.86 - depth * 0.26, 0.56, 0.88) :
          clamp(0.90 - depth * 0.50, 0.36, 0.92);
        entry.scaleGoal = (item.active || item.hovered) ? 1.03 :
          item.kind === "sector" ? 1 : clamp(1 - depth * 0.14, 0.85, 1);
        next.set(item.id, entry);
      }
      const children = Array.from(next.values(), entry => entry.el);
      const previous = Array.from(chipNodes.values(), entry => entry.el);
      if (children.length !== previous.length || children.some((el, i) => el !== previous[i])) {
        chipsLayer.replaceChildren(...children);
      }
      chipNodes = next;
    }

    function screenTag(text, x, y, width, height, cls, accent) {
      const w = Math.max(0, Math.min(width - 8, text.length * 6.2 + 14)), h = 17;
      const left = clamp(x - w / 2, 4, width - w - 4), top = clamp(y, 4, height - h - 4);
      const tag = svg("g", {class:cls, transform:`translate(${left},${top})`});
      tag.append(svg("rect", {width:w, height:h, rx:2}));
      if (accent) tag.append(svg("line", {x1:1, y1:3, x2:1, y2:h - 3, stroke:accent, "stroke-width":2}));
      const caption = svg("text", {x:7, y:12});
      caption.textContent = text;
      tag.append(caption);
      return tag;
    }

    function update(state, screenOf, width, height, zoom, reserved, at, force = false) {
      layer.setAttribute("viewBox", `0 0 ${width} ${height}`);

      const stateKey = [state.scene.profile, state.nodes.map(n => n.id).join(","), state.selected, state.hover,
        state.focus, state.labelsEnabled, width, height, zoom > 1.15, zoom > 0.7, reserved.join(",")].join("|");
      if (force || stateKey !== lastKey || at - lastPlanAt >= C.fx.label_pass_ms) {
        const items = labelItems(state.scene, state.g, state.nodes, screenOf, state.labelsEnabled);
        const prior = new Map(Array.from(chipNodes, ([id, entry]) => [id, entry.item.offset]));
        syncChips(labelPlan(items, state, [width, height], zoom, reserved, prior));
        lastPlanAt = at;
        lastKey = stateKey;
      }
      // Only the collision displacement is damped; the world anchor follows the render camera immediately.
      const blend = !state.moving || lastDrawAt === null ? 1 : 1 - Math.exp(-Math.max(0, at - lastDrawAt) / 105);
      lastDrawAt = at;
      const easeTo = (value, goal) => value === undefined || Math.abs(value - goal) < 0.005 ?
        goal : value + (goal - value) * blend;
      chipRects = [];
      for (const [id, entry] of chipNodes) {
        const {el, item, tether, anchor, body} = entry;
        const p = screenOf(item.kind === "node" ? state.g.points.get(id) : item.world);
        const visible = p && p[2] > -1 && p[2] < 1;
        el.setAttribute("visibility", visible ? "visible" : "hidden");
        if (!visible) continue;
        entry.dx = easeTo(entry.dx, item.offset[0]);
        entry.dy = easeTo(entry.dy, item.offset[1]);
        entry.opacity = easeTo(entry.opacity, entry.opacityGoal);
        entry.scale = easeTo(entry.scale, entry.scaleGoal);
        const x = p[0] + entry.dx, y = p[1] + entry.dy;
        el.setAttribute("transform", `translate(${x.toFixed(2)},${y.toFixed(2)})`);
        el.setAttribute("opacity", entry.opacity.toFixed(3));
        if (!tether) continue;
        const ax = (-entry.dx).toFixed(2), ay = (-entry.dy).toFixed(2);
        const w = item.w * entry.scale, h = item.h * entry.scale;
        const endX = clamp(-entry.dx, 0, w), endY = clamp(-entry.dy, 0, h);
        const elbowX = clamp(-entry.dx, -6, w + 6);
        tether.setAttribute("d", `M${ax},${ay} L${elbowX.toFixed(2)},${endY.toFixed(2)} L${endX.toFixed(2)},${endY.toFixed(2)}`);
        anchor.setAttribute("cx", ax);
        anchor.setAttribute("cy", ay);
        body.setAttribute("transform", `scale(${entry.scale.toFixed(4)})`);
        chipRects.push([x, y, x + w, y + h, id]);
      }

      if (state.selected !== lockId) { lockId = state.selected; lockAt = at; }
      const retChildren = [];
      for (const id of state.visibleBoundaries) {
        const b = state.g.shells.get(id);
        const text = "BOUNDARY · " + b.label;
        const halfWidth = text.length * 3.1 + 7;
        const points = Array.from({length:12}, (_, i) => screenOf(boundaryPoint(b, i * Math.PI / 6)))
          .filter(p => p && p[2] > -1 && p[2] < 1 && p[0] >= 0 && p[0] <= width && p[1] >= 0 && p[1] <= height)
          .sort((a, b) => a[1] - b[1]);
        const anchor = points.find(([x, y]) => y >= 22 &&
          !reserved.some(([x0, y0, x1, y1]) => x + halfWidth > x0 && x - halfWidth < x1 && y - 22 < y1 && y - 5 > y0))
          ?? points[0] ?? screenOf(b.center);
        if (anchor && anchor[2] > -1 && anchor[2] < 1) {
          retChildren.push(screenTag(text, anchor[0], anchor[1] - 22, width, height, "boundary-tag", b.color));
        }
      }
      const drawTarget = (id, mode) => {
        const n = state.scene.nodes.find(row => row.id === id);
        if (!n) return;
        const p = screenOf(state.g.points.get(id));
        if (!p || p[2] <= -1 || p[2] >= 1) return;
        const screenR = p[4] ?? 10;
        let s = Math.max(18, screenR * 1.5 + 8);
        if (mode === "selected") {
          if (state.moving) {
            const lockT = clamp((at - lockAt) / 260, 0, 1);
            const lockScale = 2.2 - 1.2 * ease(lockT);
            const pulseOff = lockT >= 1 ? 2 * Math.sin(at * Math.PI / 1000) : 0;
            s = s * lockScale + pulseOff;
          }
          retChildren.push(bracketPaths(p[0], p[1], s, 7, {stroke:"#6e3bff", "stroke-width":3.2, "stroke-opacity":0.28}));
          retChildren.push(bracketPaths(p[0], p[1], s, 7, {stroke:"#6e3bff", "stroke-width":1.6}));
          const tag = svg("text", {x:p[0] + s + 6, y:p[1] - s + 9, class:"reticle-label"});
          tag.textContent = "LOCK · " + n.short_label.toUpperCase();
          retChildren.push(tag);
        } else if (mode === "hover") {
          retChildren.push(bracketPaths(p[0], p[1], s * 0.86, 6, {stroke:"#00c8ff", "stroke-width":1.2, "stroke-opacity":0.78}));
        } else {
          retChildren.push(bracketPaths(p[0], p[1], s * 0.92, 6, {
            stroke:"#eef3ff", "stroke-width":1.1, "stroke-dasharray":"3 2", "stroke-opacity":0.8
          }));
        }
      };
      if (state.focus && state.focus !== state.selected && state.focus !== state.hover) drawTarget(state.focus, "focus");
      if (state.hover && state.hover !== state.selected) drawTarget(state.hover, "hover");
      if (state.selected) drawTarget(state.selected, "selected");
      if (state.hover) {
        const row = state.scene.nodes.find(n => n.id === state.hover);
        const p = row && screenOf(state.g.points.get(row.id));
        if (p && p[2] > -1 && p[2] < 1) {
          const health = current(row, state.now) ? row.status : U;
          retChildren.push(screenTag(row.label + " · " + health + " · " + row.freshness,
            p[0], p[1] + Math.max(20, p[4] + 8), width, height, "hover-tooltip"));
        }
      }
      reticleLayer.replaceChildren(...retChildren);
    }

    return {
      update,
      count: () => chipNodes.size,
      pickChip(x, y) {
        for (let i = chipRects.length - 1; i >= 0; i--) {
          const [x0, y0, x1, y1, id] = chipRects[i];
          if (x >= x0 && x <= x1 && y >= y0 && y <= y1) return id;
        }
        return null;
      }
    };
  }

  function createMinimap(el) {
    const k3 = 74 / (C.shellRadius.governance + 25);
    const bgGroup = svg("g"), staticGroup = svg("g"), blipsGroup = svg("g");
    const wedge = svg("polygon", {fill:"rgba(139,120,255,.11)", stroke:"rgba(139,120,255,.65)", "stroke-width":1.1, points:"84,84 74,64 94,64"});
    const targetDot = svg("circle", {cx:84, cy:84, r:2.3, fill:"#6e3bff"});
    bgGroup.append(
      svg("line", {x1:84, y1:18, x2:84, y2:162, stroke:"rgba(238,243,255,.06)", "stroke-width":1}),
      svg("line", {x1:8, y1:84, x2:160, y2:84, stroke:"rgba(238,243,255,.06)", "stroke-width":1})
    );
    const title = svg("text", {x:8, y:13, class:"mm-title"});
    title.textContent = "MAP · TOP";
    bgGroup.append(title);
    const blipCircles = Array.from({length:8}, () => {
      const c = svg("circle", {cx:84, cy:84, r:0, fill:"none", "stroke-width":1.3, opacity:0});
      blipsGroup.append(c);
      return c;
    });
    el.replaceChildren(bgGroup, staticGroup, wedge, blipsGroup, targetDot);
    let sectorDots = [], plainScale = {cx:0, cy:0, k:0.18}, lastKey = "";

    function map3D(p) { return [84 + p[0] * k3, 84 + p[2] * k3]; }
    function mapPlain(p) {
      const [px, py] = project(p);
      return [84 + (px - plainScale.cx) * plainScale.k, 84 + (py - plainScale.cy) * plainScale.k];
    }

    function rebuild(scene, g, nodes, viewMode, fitBox) {
      const key = [scene.profile, viewMode, nodes.map(n => n.id).join(",")].join("|");
      if (key === lastKey) return;
      lastKey = key;
      if (fitBox) {
        plainScale = {cx:fitBox[0] + fitBox[2] / 2, cy:fitBox[1] + fitBox[3] / 2, k:136 / Math.max(1, fitBox[2], fitBox[3])};
      }
      const mapPt = viewMode === "3d" ? map3D : mapPlain;
      const children = [];
      for (const r of Object.values(scene.profile === "the-swarm" ? C.swarmRadius : C.shellRadius).filter(Boolean)) {
        children.push(svg("circle", {
          cx:84, cy:84, r:(r * k3).toFixed(1), fill:"none",
          stroke:"rgba(238,243,255,.09)", "stroke-dasharray":"2 3", "stroke-width":1
        }));
      }
      for (const n of nodes) {
        const [mx, my] = mapPt(g.points.get(n.id));
        const dot = svg("circle", {
          cx:mx.toFixed(1), cy:my.toFixed(1), r:1.6,
          fill:C.colors[n.color_role], "fill-opacity":0.75, class:"mm-node"
        });
        dot.dataset.nodeId = n.id;
        children.push(dot);
      }
      sectorDots = [];
      const bySec = new Map();
      for (const n of nodes) {
        if (!bySec.has(n.sector)) bySec.set(n.sector, []);
        bySec.get(n.sector).push(n);
      }
      [...bySec.keys()].sort(ascii).forEach((sec, idx) => {
        const members = bySec.get(sec);
        const avg = [0, 0, 0];
        for (const m of members) {
          const p = g.points.get(m.id);
          avg[0] += p[0] / members.length; avg[1] += p[1] / members.length; avg[2] += p[2] / members.length;
        }
        const [mx, my] = mapPt(avg);
        sectorDots.push({sector:sec, x:mx, y:my});
        const c = svg("circle", {cx:mx.toFixed(1), cy:my.toFixed(1), r:3.4, fill:"#6e3bff", "fill-opacity":0.85, class:"mm-sector"});
        const t = svg("text", {x:(mx + 4.5).toFixed(1), y:(my + 3).toFixed(1), class:"mm-sec-txt"});
        t.textContent = String(idx + 1).padStart(2, "0");
        children.push(c, t);
      });
      staticGroup.replaceChildren(...children);
    }

    function renderBlips(g, viewMode, liveEvents, demoRipples, at) {
      const mapPt = viewMode === "3d" ? map3D : mapPlain;
      const combined = [
        ...liveEvents.map(ev => ({id:ev.id, start:ev.start, color:"#00c8ff"})),
        ...demoRipples.map(rp => ({id:rp.id, start:rp.start, color:"#6e3bff"}))
      ].slice(-8);
      blipCircles.forEach((circle, i) => {
        const item = combined[i];
        if (!item || !g.points.has(item.id)) { circle.setAttribute("opacity", "0"); return; }
        const t = clamp((at - item.start) / 900, 0, 1);
        if (t >= 1) { circle.setAttribute("opacity", "0"); return; }
        const [mx, my] = mapPt(g.points.get(item.id));
        circle.setAttribute("cx", mx.toFixed(1));
        circle.setAttribute("cy", my.toFixed(1));
        circle.setAttribute("r", (2 + 7 * t).toFixed(1));
        circle.setAttribute("stroke", item.color);
        circle.setAttribute("opacity", ((1 - t) * 0.85).toFixed(2));
      });
    }

    function update3D(cam, g, liveEvents, demoRipples, at) {
      let ax = 84 + cam.camX * k3, ay = 84 + cam.camZ * k3;
      const off = Math.hypot(ax - 84, ay - 84);
      if (off > 78) { ax = 84 + (ax - 84) * 78 / off; ay = 84 + (ay - 84) * 78 / off; }
      const tx = 84 + cam.targetX * k3, ty = 84 + cam.targetZ * k3;
      let dx = tx - ax, dy = ty - ay, dl = Math.hypot(dx, dy);
      if (dl < 1e-3) { dx = 0; dy = -1; dl = 1; }
      const baseAngle = Math.atan2(dy, dx);
      const half = Math.atan(Math.tan(rad(21)) * clamp(cam.aspect, 0.5, 2.5));
      const len = clamp(Math.hypot(cam.camX - cam.targetX, cam.camZ - cam.targetZ) * k3, 28, 138);
      const lx = ax + Math.cos(baseAngle - half) * len, ly = ay + Math.sin(baseAngle - half) * len;
      const rx = ax + Math.cos(baseAngle + half) * len, ry = ay + Math.sin(baseAngle + half) * len;
      wedge.setAttribute("points", `${ax.toFixed(1)},${ay.toFixed(1)} ${lx.toFixed(1)},${ly.toFixed(1)} ${rx.toFixed(1)},${ry.toFixed(1)}`);
      targetDot.setAttribute("cx", clamp(tx, 6, 162).toFixed(1));
      targetDot.setAttribute("cy", clamp(ty, 6, 162).toFixed(1));
      renderBlips(g, "3d", liveEvents, demoRipples, at);
    }

    function updatePlain(box, g, liveEvents, demoRipples, at) {
      const cx = 84 + (box[0] + box[2] / 2 - plainScale.cx) * plainScale.k;
      const cy = 84 + (box[1] + box[3] / 2 - plainScale.cy) * plainScale.k;
      const hw = clamp((box[2] * plainScale.k) / 2, 10, 76);
      const hh = clamp((box[3] * plainScale.k) / 2, 10, 76);
      wedge.setAttribute("points", `${(cx).toFixed(1)},${(cy + hh).toFixed(1)} ${(cx - hw).toFixed(1)},${(cy - hh).toFixed(1)} ${(cx + hw).toFixed(1)},${(cy - hh).toFixed(1)}`);
      targetDot.setAttribute("cx", clamp(cx, 6, 162).toFixed(1));
      targetDot.setAttribute("cy", clamp(cy, 6, 162).toFixed(1));
      renderBlips(g, "plain", liveEvents, demoRipples, at);
    }

    function pick(localX, localY, viewMode) {
      const ux = localX * 168 / Math.max(1, el.clientWidth || 168);
      const uy = localY * 168 / Math.max(1, el.clientHeight || 168);
      for (const s of sectorDots) {
        if (Math.hypot(ux - s.x, uy - s.y) <= 16) return {kind:"sector", sector:s.sector};
      }
      if (Math.hypot(ux - 84, uy - 84) <= 10) return {kind:"core"};
      if (viewMode === "3d") return {kind:"xz", x:(ux - 84) / k3, z:(uy - 84) / k3};
      return {kind:"xy", x:plainScale.cx + (ux - 84) / plainScale.k, y:plainScale.cy + (uy - 84) / plainScale.k};
    }

    return {rebuild, update3D, updatePlain, pick};
  }

  function drawPlainSky(layer) {
    const defs = svg("defs");
    const glyphs = DEEP_SPACE.map(({kind, direction:[x, y, z], color, tilt}, i) => {
      const tint = "#" + color.toString(16), gradient = "plain-sky-glow-" + i;
      const lon = Math.atan2(z, x) / (2 * Math.PI) + 0.5, lat = 0.5 - Math.asin(y) / Math.PI;
      const glyph = svg("svg", {
        x:(6 + lon * 88) + "%", y:(6 + lat * 88) + "%", width:1, height:1,
        overflow:"visible", "data-kind":kind
      });
      const halo = svg("radialGradient", {id:gradient});
      halo.append(svg("stop", {"stop-color":tint}), svg("stop", {
        offset:1, "stop-color":tint, "stop-opacity":0
      }));
      defs.append(halo);
      const shape = svg("g", {transform:"rotate(" + tilt * 180 / Math.PI + ")"});
      const [rx, ry, opacity] = {
        "black-hole":[20, 7, 0.25], galaxy:[30, 13, 0.19], planet:[12, 12, 0.26], nebula:[68, 30, 0.14]
      }[kind];
      shape.append(svg("ellipse", {rx, ry, opacity, fill:"url(#" + gradient + ")"}));
      if (kind === "galaxy") {
        shape.append(svg("path", {
          d:"M 0 0 q 9 -8 23 -2 M 0 0 q -9 8 -23 2", fill:"none", stroke:tint, opacity:0.22
        }));
      } else if (kind === "black-hole" || kind === "planet") {
        const blackHole = kind === "black-hole";
        shape.append(svg("circle", {r:blackHole ? 5 : 7, fill:blackHole ? "#010103" : "#161d29",
          stroke:tint, "stroke-opacity":blackHole ? 0.12 : 0.26}));
        shape.append(svg("ellipse", {rx:blackHole ? 12 : 15, ry:3.5, fill:"none",
          stroke:tint, "stroke-opacity":0.22}));
      }
      glyph.append(shape);
      return glyph;
    });
    layer.replaceChildren(defs, ...glyphs);
  }

  function plain(layer, overlay) {
    let box = [-360, -360, 720, 720], saved = null, fitFull = [-360, -360, 720, 720];
    let fxGroup = null, edgeCurves = new Map(), nodeHalos = new Map(), plainPhase = new Map(), lastAnim = 0;
    const size = () => [Math.max(1, layer.clientWidth), Math.max(1, layer.clientHeight)];
    function fitRect(goal) {
      const [width, height] = size(), [x, y, w, h] = goal, scale = Math.max(w / width, h / height);
      const next = [width * scale, height * scale];
      box = [x + (w - next[0]) / 2, y + (h - next[1]) / 2, ...next];
    }
    function screen2D(pt2, radiusWorld = 8) {
      const [width, height] = size();
      const pxPerUnit = width / Math.max(1, box[2]);
      return [(pt2[0] - box[0]) * pxPerUnit, (pt2[1] - box[1]) * height / Math.max(1, box[3]), 0, 0, radiusWorld * pxPerUnit];
    }
    function screen3D(pt3) { return screen2D(project(pt3), 10); }

    function renderFx(state, at) {
      if (!fxGroup) return;
      const children = [];
      if (state.moving) {
        const dt = lastAnim ? clamp(at - lastAnim, 0, 100) : 16;
        lastAnim = at;
        const liveEdges = state.edges.filter(e => eligibleEdge(e, state.now));
        for (const e of liveEdges) {
          const cData = edgeCurves.get(e.id);
          if (!cData) continue;
          const p = ((plainPhase.get(e.id) ?? 0) + dt * 0.00045) % 1;
          plainPhase.set(e.id, p);
          const head = bezier2(cData.a, cData.c, cData.b, p);
          const tail = bezier2(cData.a, cData.c, cData.b, Math.max(0, p - 0.07));
          children.push(
            svg("line", {x1:tail[0], y1:tail[1], x2:head[0], y2:head[1], stroke:"#00c8ff", "stroke-width":2.2, "stroke-opacity":0.75}),
            svg("circle", {cx:head[0], cy:head[1], r:2.8, fill:"#eef3ff", stroke:"#00c8ff", "stroke-width":1.2})
          );
        }
        for (const pkt of (state.demo ? state.demo.packets(at) : [])) {
          const cData = edgeCurves.get(pkt.edgeId);
          if (!cData) continue;
          const head = bezier2(cData.a, cData.c, cData.b, pkt.t);
          const tail = bezier2(cData.a, cData.c, cData.b, Math.max(0, pkt.t - 0.08));
          children.push(
            svg("line", {x1:tail[0], y1:tail[1], x2:head[0], y2:head[1], stroke:"#6e3bff", "stroke-width":2.4, "stroke-opacity":0.85}),
            svg("circle", {cx:head[0], cy:head[1], r:3.0, fill:"#eef3ff", stroke:"#6e3bff", "stroke-width":1.3})
          );
        }
        const allRipples = [
          ...state.events.map(ev => ({id:ev.id, start:ev.start, color:"#00c8ff"})),
          ...(state.demo ? state.demo.ripples(at).map(rp => ({id:rp.id, start:rp.start, color:"#6e3bff"})) : [])
        ];
        for (const rp of allRipples) {
          if (!state.g.points.has(rp.id)) continue;
          const [rx, ry] = project(state.g.points.get(rp.id));
          const t = clamp((at - rp.start) / 1500, 0, 1);
          children.push(svg("circle", {
            cx:rx, cy:ry, r:(12 + t * 34).toFixed(1), fill:"none",
            stroke:rp.color, "stroke-width":1.6, "stroke-opacity":((1 - t) * 0.72).toFixed(2)
          }));
        }
        for (const [id, haloInfo] of nodeHalos) {
          const aDemo = state.demo ? state.demo.nodeEnergy(id, at) : 0;
          const a = Math.max(haloInfo.liveA, aDemo);
          const b = smooth01(0.5 + 0.5 * Math.sin((2 * Math.PI * at) / (3400 - 1100 * Math.min(1, a)) + haloInfo.phi));
          haloInfo.el.setAttribute("r", (haloInfo.r + 3.5 + (2.5 + 5 * a) * b).toFixed(1));
          if (aDemo > haloInfo.liveA && haloInfo.health !== "crit" && haloInfo.health !== "warn") {
            haloInfo.el.setAttribute("stroke", "#6e3bff");
          } else {
            haloInfo.el.setAttribute("stroke", haloInfo.stroke);
          }
        }
      }
      fxGroup.replaceChildren(...children);
    }

    function draw(state, at = 0, reserved = []) {
      layer.setAttribute("viewBox", box.join(" "));
      const {g, nodes, edges, selected, focusedShell, visibleBoundaries, highlight, traceLinks, now} = state;
      const root = svg("g");
      edgeCurves = new Map();
      nodeHalos = new Map();

      for (const r of Object.values(state.scene.profile === "the-swarm" ? C.swarmRadius : C.shellRadius).filter(Boolean)) {
        const ringPts = [];
        for (let i = 0; i < 64; i++) {
          const th = (i / 64) * Math.PI * 2;
          ringPts.push(project([Math.sin(th) * r, 0, -Math.cos(th) * r]).join(","));
        }
        root.append(svg("polygon", {
          points:ringPts.join(" "), fill:"none", stroke:"rgba(238,243,255,.07)",
          "stroke-dasharray":"2 5", "stroke-width":1
        }));
      }
      const [coreX, coreY] = project([0, 0, 0]);
      for (const cr of [26, 40, 56]) {
        root.append(svg("circle", {
          cx:coreX, cy:coreY, r:cr, fill:"none", stroke:"rgba(238,243,255,.22)",
          "stroke-dasharray":"1.5 4.5", "stroke-width":1.2
        }));
      }

      for (const id of visibleBoundaries) {
        const b = g.shells.get(id), focused = id === focusedShell;
        const ring = svg("g", {class:"boundary-ring"});
        const points = Array.from({length:64}, (_, i) => project(boundaryPoint(b, i * Math.PI / 32)).join(",")).join(" ");
        ring.append(svg("polygon", {
          points, fill:"none", stroke:"#364457", "stroke-width":1.5, "vector-effect":"non-scaling-stroke"
        }), svg("polygon", {
          points, fill:"none", stroke:b.color, "stroke-opacity":focused ? 0.95 : 0.68,
          "stroke-width":focused ? 2 : 1.2, "stroke-dasharray":"7 5 2 5", "vector-effect":"non-scaling-stroke"
        }));
        root.append(ring);
      }

      const related = new Set();
      if (selected) {
        related.add(selected);
        for (const e of edges) {
          if (e.source === selected) related.add(e.target);
          if (e.target === selected) related.add(e.source);
        }
        for (const id of state.traceNodes ?? []) related.add(id);
      }

      for (const e of edges) {
        const a3 = g.points.get(e.source), b3 = g.points.get(e.target), c3 = arc(a3, b3, e.id);
        const a = project(a3), c = project(c3), b = project(b3);
        edgeCurves.set(e.id, {a, c, b});
        const isTrace = traceLinks.has(e.id);
        const isIn = selected && e.target === selected, isOut = selected && e.source === selected;
        const isLive = eligibleEdge(e, now);
        const demoE = state.demo ? state.demo.edgeEnergy(e.id, at) : 0;
        const dimmed = selected && !isIn && !isOut && !isTrace;
        const color = isTrace ? "#e8920c" : isIn ? "#00c8ff" : isOut ? "#6e3bff" :
          isLive ? "#00c8ff" : demoE > 0.05 ? "#6e3bff" : "#5a6690";
        const pathD = `M${a[0].toFixed(1)},${a[1].toFixed(1)} Q${c[0].toFixed(1)},${c[1].toFixed(1)} ${b[0].toFixed(1)},${b[1].toFixed(1)}`;
        if ((isTrace || isIn || isOut || isLive || demoE > 0.05) && !dimmed) {
          root.append(svg("path", {
            d:pathD, fill:"none", stroke:color,
            "stroke-width":3.4, "stroke-opacity":(0.18 + 0.35 * Math.max(demoE, isTrace || isIn || isOut ? 0.9 : 0.5)).toFixed(2)
          }));
        }
        root.append(svg("path", {
          d:pathD, fill:"none", stroke:color,
          "stroke-width":isTrace || isIn || isOut ? 1.9 : 1.15,
          "stroke-opacity":dimmed ? 0.08 : 0.52
        }));
        const mid = bezier2(a, c, b, 0.62), tan = bezier2Tan(a, c, b, 0.62);
        const tl = Math.hypot(tan[0], tan[1]) || 1, ux = tan[0] / tl, uy = tan[1] / tl;
        root.append(svg("polygon", {
          fill:color, "fill-opacity":dimmed ? 0.14 : 0.85,
          points:[
            [mid[0] + 4.8 * ux, mid[1] + 4.8 * uy],
            [mid[0] - 3.6 * ux + 3.2 * uy, mid[1] - 3.6 * uy - 3.2 * ux],
            [mid[0] - 3.6 * ux - 3.2 * uy, mid[1] - 3.6 * uy + 3.2 * ux]
          ].map(p => p.map(v => v.toFixed(1)).join(",")).join(" ")
        }));
      }

      fxGroup = svg("g");
      root.append(fxGroup);

      const [width, height] = size(), hitWorld = C.fx.hit_px * box[2] / width;
      const sorted = [...nodes].sort((a, b) =>
        Number(highlight.has(a.id) || a.id === selected) - Number(highlight.has(b.id) || b.id === selected)
      );
      for (const n of sorted) {
        const [x, y] = project(g.points.get(n.id)), r = nodeSize(n), color = C.colors[n.color_role];
        const liveNow = current(n, now);
        const currentPulse = liveNow ? pulse(n) : 0;
        const health = liveNow ? n.status : U;
        const stroke = health === "crit" ? "#e01e4f" : health === "warn" ? "#e87a14" : color;
        const emphasized = selected === n.id || highlight.has(n.id);
        const dimmed = selected && !related.has(n.id) && !highlight.has(n.id);
        const nodeG = svg("g", dimmed ? {opacity:String(C.fx.dim)} : {});
        const haloCircle = svg("circle", {
          cx:x, cy:y, r:r + 4.5, fill:stroke, "fill-opacity":emphasized ? 0.16 : 0.08,
          stroke, "stroke-opacity":emphasized ? 0.95 : 0.22 + currentPulse / 190,
          "stroke-width":emphasized ? 2.2 : 1.3
        });
        nodeG.append(haloCircle);
        nodeHalos.set(n.id, {
          el:haloCircle, r, stroke, health, liveA:currentPulse / 100,
          phi:(hash32(n.id) / 4294967296) * Math.PI * 2
        });
        if (health === "crit" || health === "warn") {
          const shape = health === "crit" ? [[x, y - r], [x + r, y], [x, y + r], [x - r, y]] :
            [[x, y - r], [x + r, y + r], [x - r, y + r]];
          nodeG.append(svg("polygon", {points:shape.map(p => p.join(",")).join(" "), fill:stroke, stroke:"#eef3ff", "stroke-width":1}));
        } else {
          nodeG.append(svg("circle", {
            cx:x, cy:y, r, fill:health === "ok" ? "#101828" : "#090d18",
            stroke, "stroke-width":health === "ok" ? 2.2 : 1.6
          }));
        }
        const target = svg("circle", {
          cx:x, cy:y, r:Math.max(hitWorld, r * 1.6), fill:"transparent",
          class:"graph-hit", "data-id":n.id, "aria-label":n.label + " · " + health + " · " + n.freshness
        });
        nodeG.append(target);
        root.append(nodeG);
      }
      layer.replaceChildren(root);
      renderFx(state, at);
      const zoom = box[2] / Math.max(1, fitFull[2]);
      overlay.update(state, screen3D, width, height, zoom, reserved, at, true);
    }

    function animate(state, at, reserved = []) {
      renderFx(state, at);
      const [width, height] = size();
      const zoom = box[2] / Math.max(1, fitFull[2]);
      overlay.update(state, screen3D, width, height, zoom, reserved, at, false);
    }

    return {
      draw, animate,
      get viewBox() { return [...box]; },
      get fitBox() { return [...fitFull]; },
      screen(pt3) { return screen3D(pt3); },
      resize() { if (saved) fitRect(saved); },
      frame(ids, g, full = false) {
        saved = fullBox(g, ids);
        if (full && g.shells.size) {
          const [x, y, w, h] = saved;
          const bounds = [...g.shells.values()].map(shell => [...project(shell.center), shell.radius]);
          const x0 = Math.min(x, ...bounds.map(([px, , r]) => px - r - 18));
          const y0 = Math.min(y, ...bounds.map(([, py, r]) => py - r - 18));
          saved = [
            x0, y0,
            Math.max(x + w, ...bounds.map(([px, , r]) => px + r + 18)) - x0,
            Math.max(y + h, ...bounds.map(([, py, r]) => py + r + 18)) - y0
          ];
        }
        if (full) fitFull = [...saved];
        fitRect(saved);
      },
      centerAt(x, y) {
        box = [x - box[2] / 2, y - box[3] / 2, box[2], box[3]];
        saved = [...box];
      },
      pan(dx, dy) {
        const [width, height] = size();
        box[0] -= dx * box[2] / width; box[1] -= dy * box[3] / height;
        saved = [...box];
      },
      zoom(scale, clientX, clientY) {
        const rect = layer.getBoundingClientRect(), [width, height] = size();
        const ux = clientX === undefined ? 0.5 : (clientX - rect.left) / width;
        const uy = clientY === undefined ? 0.5 : (clientY - rect.top) / height;
        const k = clamp(box[2] * scale, 30, 2800) / box[2];
        box = [box[0] + ux * box[2] * (1 - k), box[1] + uy * box[3] * (1 - k), box[2] * k, box[3] * k];
        saved = [...box];
      }
    };
  }

  function resolveBundle(raw) {
    if (!raw) return null;
    const core = raw.THREE ?? raw;
    if (!core.WebGLRenderer || !raw.OrbitControls) return null;
    const {OrbitControls, EffectComposer, RenderPass, UnrealBloomPass, OutputPass} = raw;
    return {...core, OrbitControls, EffectComposer, RenderPass, UnrealBloomPass, OutputPass};
  }
  function clearVelocity(control) {
    control._sphericalDelta.set(0, 0, 0);
    control._panOffset.set(0, 0, 0);
    control._scale = 1;
    control._performCursorZoom = false;
  }
  function orbitPose(T, center, distance, phase, azimuth, elevation) {
    const yaw = azimuth + phase * Math.PI / 11000;
    const pitch = elevation + 0.17 * Math.sin(phase / 2700);
    return new T.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(distance).add(center);
  }

  function makeTextures(T) {
    const size = 64;
    const dotBuf = new Uint8Array(size * size * 4);
    const glowBuf = new Uint8Array(size * size * 4);
    const half = (size - 1) / 2;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const d = Math.hypot(x - half, y - half) / half;
        const idx = (y * size + x) * 4;
        const da = d <= 0.72 ? 1 : d >= 1 ? 0 : 1 - smooth01((d - 0.72) / 0.28);
        dotBuf[idx] = dotBuf[idx + 1] = dotBuf[idx + 2] = 255;
        dotBuf[idx + 3] = Math.round(da * 255);
        const ga = d >= 1 ? 0 : Math.pow(1 - d, 1.55);
        glowBuf[idx] = glowBuf[idx + 1] = glowBuf[idx + 2] = 255;
        glowBuf[idx + 3] = Math.round(ga * 255);
      }
    }
    const dotTex = new T.DataTexture(dotBuf, size, size, T.RGBAFormat);
    const glowTex = new T.DataTexture(glowBuf, size, size, T.RGBAFormat);
    dotTex.needsUpdate = true; glowTex.needsUpdate = true;
    return {dotTex, glowTex};
  }

  function sampleFlatCurve(pts, u, outVec) {
    const t = clamp(u, 0, 1) * 32;
    const i = Math.min(31, Math.floor(t)), f = t - i;
    const o0 = i * 3, o1 = (i + 1) * 3;
    outVec.set(
      pts[o0] + (pts[o1] - pts[o0]) * f,
      pts[o0 + 1] + (pts[o1 + 1] - pts[o0 + 1]) * f,
      pts[o0 + 2] + (pts[o1 + 2] - pts[o0 + 2]) * f
    );
    return outVec;
  }

  const DEPTH_GLSL = `
    uniform float uFogDensity;
    float transmission(float depth) {
      float haze = uFogDensity * depth;
      return exp(-haze * haze);
    }`;
  const NODE_VERT = `
    varying vec3 vN; varying vec3 vView; varying vec3 vLocal;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalMatrix * normal;
      vView = -mv.xyz;
      vLocal = position;
      gl_Position = projectionMatrix * mv;
    }`;
  const NODE_FRAG = `
    ${DEPTH_GLSL}
    uniform vec3 uTint; uniform vec3 uShellDark; uniform vec3 uShellLight; uniform vec3 uVoid;
    uniform float uEnergy; uniform float uDim; uniform float uTime; uniform float uCore;
    varying vec3 vN; varying vec3 vView; varying vec3 vLocal;
    void main() {
      vec3 N = normalize(vN);
      vec3 V = normalize(vView);
      vec3 L = normalize(vec3(-0.45, 0.68, 0.58));
      float facing = max(dot(N, V), 0.0);
      float diffuse = max(dot(N, L), 0.0);
      float glint = pow(max(dot(reflect(-L, N), V), 0.0), 56.0);
      float fresnel = pow(1.0 - facing, 3.0);
      float energy = clamp(uEnergy, 0.0, 1.25);
      vec3 p = normalize(vLocal);
      float flow = 0.56 * uTime;
      float seam = sin(10.0 * p.x + 7.0 * p.z + 2.3 * sin(8.0 * p.y - 4.0 * p.z + flow) - flow);
      float branch = sin(15.0 * p.y - 5.0 * p.x + 1.8 * sin(9.0 * p.z + 3.0 * p.x - flow));
      float vein = (1.0 - smoothstep(0.04, 0.29, abs(seam))) *
        (0.25 + 0.75 * smoothstep(-0.45, 0.85, branch));
      float eddy = 0.82 + 0.18 * sin(6.0 * p.x - 7.0 * p.z + flow + 1.8 * branch);
      float innerCore = pow(facing, 1.7) * (0.53 + 0.62 * energy) * eddy;
      float glass = (1.0 - smoothstep(0.12, 0.72, facing)) * (0.23 + 0.77 * diffuse);
      vec3 shell = mix(uShellDark, uShellLight, glass);
      vec3 warmHeart = mix(uTint, vec3(1.0, 0.18, 0.006), 0.25);
      vec3 plasma = uTint * innerCore + warmHeart * pow(facing, 5.0) * (0.10 + 0.24 * uCore);
      float cyanChannel = 0.15 * uCore * vein * smoothstep(0.15, 0.9, facing);
      vec3 emission = plasma + vec3(0.0, 0.57, 1.0) * cyanChannel +
        uTint * (fresnel * (0.73 + 0.49 * energy) + vein * (0.17 + 0.40 * energy)) +
        mix(uTint, vec3(0.57, 0.72, 0.90), 0.38) * (0.27 * glint);
      gl_FragColor = vec4(mix(uVoid, (shell + emission) * uDim, transmission(vView.z)), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;

  const POINT_GLSL = `
    ${DEPTH_GLSL}
    uniform float uPixelScale;
    varying vec3 vLight; varying float vOpacity;
    float pointSize(float size, float depth) {
      return clamp(size * uPixelScale / max(1.0, depth), 1.0, 32.0);
    }`;
  const GLOW_FRAG = `
    varying vec3 vLight; varying float vOpacity;
    void main() {
      float r = length(2.0 * gl_PointCoord - 1.0);
      float falloff = 1.0 - smoothstep(0.12, 1.0, r);
      float glow = falloff * (0.38 + 0.62 * exp(-7.0 * r * r));
      gl_FragColor = vec4(vLight, glow * vOpacity);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const SWARM_VERT = `
    ${POINT_GLSL}
    uniform float uTime; uniform float uBurst;
    uniform vec2 uNodeState[NODE_COUNT];
    attribute vec3 aAnchor; attribute vec3 aColor; attribute vec3 aSeed;
    attribute float aRadius; attribute float aSize; attribute float aNodeIdx;
    void main() {
      bool nebula = aNodeIdx < 0.0;
      vec2 node = vec2(0.13, 1.0);
      if (!nebula) node = uNodeState[int(aNodeIdx)];
      float energy = node.x;
      float speed = nebula ? 0.025 + 0.08 * aSeed.z : 0.15 + 0.42 * aSeed.z;
      float phase = aSeed.x + speed * uTime;
      float curl = aSeed.y + 0.7 * sin(1.7 * phase + aSeed.y);
      float radius = aRadius * (1.0 + 0.09 * sin(2.1 * phase) + 0.38 * energy + 0.22 * uBurst);
      vec3 orbit = vec3(cos(phase) * cos(curl), sin(curl), sin(phase) * cos(curl));
      vec3 offset = orbit * radius;
      if (nebula) offset *= 0.22;
      vec4 mv = modelViewMatrix * vec4(aAnchor + offset, 1.0);
      float flicker = 0.76 + 0.24 * sin(aSeed.y + 2.6 * phase);
      vLight = aColor * (0.85 + 0.62 * energy + 0.50 * uBurst);
      vOpacity = node.y * flicker * transmission(-mv.z) *
        (nebula ? 0.29 + 0.20 * uBurst : 0.44 + 0.40 * energy + 0.28 * uBurst);
      gl_PointSize = pointSize(aSize * (1.0 + 0.21 * energy + 0.28 * uBurst), -mv.z);
      gl_Position = vOpacity > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
    }`;
  const COMET_VERT = `
    ${POINT_GLSL}
    uniform vec3 uTint;
    attribute float aSize; attribute float aGlow;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vLight = uTint * (0.68 + 0.66 * aGlow);
      vOpacity = aGlow * transmission(-mv.z);
      gl_PointSize = pointSize(aSize, -mv.z);
      gl_Position = projectionMatrix * mv;
    }`;
  const COMET_BEADS = 5;
  const WEAVE_STRANDS = 192;
  const HUB_PARTICLES = 76;
  const NEBULA_PARTICLES = 1400;
  const ORBIT_YAW = 0.70, ORBIT_PITCH = 0.41;


  function threeDefense(T, graph, track) {
    const up = new T.Vector3(0,1,0), normal = new T.Vector3(0,0,1);
    const pose = new T.Object3D(), direction = new T.Vector3(), tint = new T.Color();
    const geometry = {
      core:new T.IcosahedronGeometry(1, 0), armor:new T.IcosahedronGeometry(1, 0),
      limb:new T.ConeGeometry(1, 1, 5), sensor:new T.SphereGeometry(1, 7, 5),
      shard:new T.ConeGeometry(1, 1, 4), flash:new T.SphereGeometry(1, 8, 5),
      bolt:new T.CylinderGeometry(1, 1, 1, 5), "bolt-glow":new T.CylinderGeometry(1, 1, 1, 5),
      chain:new T.CylinderGeometry(1, 1, 1, 5),
      hex:new T.TorusGeometry(1, 0.038, 4, 6), ring:new T.TorusGeometry(1, 0.025, 4, 32)
    };
    const counts = {core:16, armor:32, limb:432, sensor:96, shard:640, flash:192,
      bolt:480, "bolt-glow":576, chain:192, hex:128, ring:48};
    const layers = Object.fromEntries(Object.entries(geometry).map(([key, geo]) => {
      const solid = ["core", "armor", "limb"].includes(key);
      if (solid) {
        const normals = geo.getAttribute("normal"), color = [];
        for (let i = 0; i < normals.count; i++) {
          const sheen = 0.35 + 0.95 * Math.abs(0.35 * normals.getX(i) + 0.8 * normals.getY(i) + 0.4 * normals.getZ(i)) ** 2;
          color.push(sheen, sheen, sheen * 1.14);
        }
        geo.setAttribute("color", new T.Float32BufferAttribute(color, 3));
      }
      const material = track(new T.MeshBasicMaterial(solid ? {fog:false, vertexColors:true} : {
        fog:false, depthWrite:false, transparent:true, blending:T.AdditiveBlending
      }));
      const mesh = track(new T.InstancedMesh(track(geo), material, counts[key]));
      mesh.name = "defense-" + key;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.count = 0;
      graph.add(mesh);
      return [key, mesh];
    }));
    return intruders => {
      for (const mesh of Object.values(layers)) mesh.count = 0;
      defensePrimitives(intruders, (key, point, axis, scale, color, light) => {
        if (light <= 0) return;
        const mesh = layers[key], index = mesh.count;
        if (index >= counts[key]) return;
        mesh.count++;
        pose.position.set(...point);
        pose.scale.set(...scale);
        direction.set(...axis).normalize();
        pose.quaternion.setFromUnitVectors(key === "ring" || key === "hex" ? normal : up, direction);
        pose.updateMatrix();
        mesh.setMatrixAt(index, pose.matrix);
        tint.setRGB(...color).multiplyScalar(light);
        mesh.setColorAt(index, tint);
      });
      for (const mesh of Object.values(layers)) {
        mesh.visible = mesh.count > 0;
        if (!mesh.visible) continue;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      }
    };
  }

  function drawPlainDefense(layer, screen, intruders) {
    const items = [];
    defensePrimitives(intruders, (kind, p, axis, scale, tint, intensity) => {
      if (intensity <= 0) return;
      const [x,y] = screen(p), [rx,ry] = screen(offsetPoint(p, [1,0,0], scale[0]));
      const radius = Math.max(0.6, Math.hypot(rx-x, ry-y));
      const color = "rgb(" + tint.map(c => Math.round(255 * Math.min(1, Math.sqrt(c)))).join(",") + ")";
      const attrs = {"data-effect":kind, opacity:Math.min(1, intensity)};
      if (kind === "ring" || kind === "hex") {
        const [right, up] = transverseFrame(unit(axis));
        const count = kind === "ring" ? 24 : 6;
        const points = Array.from({length:count}, (_, i) => {
          const angle = i * 2 * Math.PI / count;
          return screen(offsetPoint(offsetPoint(p, right, scale[0] * Math.cos(angle)),
            up, scale[0] * Math.sin(angle))).slice(0, 2).join(",");
        });
        items.push(svg("polygon", {...attrs, points:points.join(" "), fill:"none", stroke:color, "stroke-width":1.3}));
      } else if (["core", "armor", "sensor", "flash"].includes(kind)) {
        const [tipX, tipY] = screen(offsetPoint(p, axis, scale[1]));
        const rx = Math.max(radius, Math.hypot(tipX - x, tipY - y));
        const angle = Math.atan2(tipY - y, tipX - x) * 180 / Math.PI;
        items.push(svg("ellipse", {...attrs, cx:x, cy:y, rx, ry:radius * 0.72, fill:color,
          transform:"rotate(" + angle + " " + x + " " + y + ")"}));
      } else {
        const v = unit(axis);
        const [x1,y1] = screen(offsetPoint(p, v, -scale[1]/2)), [x2,y2] = screen(offsetPoint(p, v, scale[1]/2));
        items.push(svg("line", {...attrs, x1,y1,x2,y2, stroke:color, "stroke-linecap":"round",
          "stroke-width":Math.max(0.7, radius * 1.6)}));
      }
    });
    layer.replaceChildren(...items);
  }

  function three(T, canvas, overlay, changed) {
    const context = canvas.getContext("webgl2", {alpha:false, antialias:true, powerPreference:"low-power"});
    if (!context) throw new Error("WebGL2 unavailable");
    const renderer = new T.WebGLRenderer({canvas, context, alpha:false, antialias:true});
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(42, 1, 1, 8000);
    scene.fog = new T.FogExp2(0x000000, 0.00080);
    const spaceFxGroup = new T.Group();
    spaceFxGroup.name = "space-fx";
    scene.add(spaceFxGroup);
    let paintDefense;
    const raycaster = new T.Raycaster(), ndc = new T.Vector2();
    let composer = null, passes = [], frameGoal = null, fly = null, resume = null, phase = 0;
    let last = 0, owner = "manual", controls, model = null;
    let fullDistance = 790, focusDistance = fullDistance, fullCenter = new T.Vector3(), width = 1, height = 1;
    let azimuth = ORBIT_YAW, elevation = ORBIT_PITCH, damping = false;
    let motionTime = 0, wasMoving = false;
    let graph, hitGroup, coreWeave, swarm, nodes, edges, shells, effects, sparksMesh, rings, packets, demoPackets, resources;
    const fogDensity = {value:scene.fog.density}, pixelScale = {value:1}, shaderTime = {value:0};
    const packetPhase = new Map(), hoverSince = new Map(), dummy = new T.Object3D();
    const scratchA = new T.Vector3(), scratchB = new T.Vector3(), scratchProj = new T.Vector3();
    const pearlColor = new T.Color(0xeef3ff), violetColor = new T.Color(C.colors["provider-violet"]);
    const cyanColor = new T.Color(C.colors["swarm-cyan"]), goldColor = new T.Color(C.colors["core-gold"]);
    const shellDark = new T.Color(0x090d18), shellLight = new T.Color(0x101828);
    const vector = p => new T.Vector3(...p);
    const track = resource => { resources.add(resource); return resource; };

    function direct() {
      for (const pass of passes) pass.dispose?.();
      passes = [];
      composer?.dispose();
      composer = null;
    }
    try {
      renderer.setClearColor(0x000000, 1);
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
      camera.position.copy(orbitPose(T, fullCenter, fullDistance, 0, ORBIT_YAW, ORBIT_PITCH));
      controls = new T.OrbitControls(camera, canvas);
      Object.assign(controls, {
        enablePan:true, screenSpacePanning:true, zoomToCursor:true, enableDamping:false,
        dampingFactor:C.fx.damping, rotateSpeed:C.fx.rotate, zoomSpeed:C.fx.zoom, panSpeed:C.fx.pan,
        minPolarAngle:0.05, maxPolarAngle:Math.PI - 0.05, minDistance:21, maxDistance:fullDistance * 1.6
      });
      controls.addEventListener("change", changed);
      controls.addEventListener("start", changed);
      try {
        composer = new T.EffectComposer(renderer);
        passes.push(new T.RenderPass(scene, camera));
        passes.push(new T.UnrealBloomPass(new T.Vector2(1, 1), 0.45, 0.55, 0.22));
        passes.push(new T.OutputPass());
        for (const pass of passes) composer.addPass(pass);
      } catch { direct(); }
    } catch (error) {
      controls?.dispose(); direct(); renderer.dispose(); throw error;
    }

    function clearModel() {
      if (graph) scene.remove(graph);
      spaceFxGroup.clear();
      for (const r of resources ?? []) r.dispose();
    }


    function starCloud(dotTex, name, count, generate, size, opacity) {
      const positions = [], colors = [];
      for (let i = 0; i < count; i++) {
        const [p, color] = generate(i);
        positions.push(...p);
        colors.push(color.r, color.g, color.b);
      }
      const geo = track(new T.BufferGeometry());
      geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
      geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      const points = new T.Points(geo, track(new T.PointsMaterial({
        size, sizeAttenuation:false, map:dotTex, transparent:true, opacity,
        depthWrite:false, fog:false, vertexColors:true, blending:T.AdditiveBlending
      })));
      points.name = name;
      spaceFxGroup.add(points);
      return points;
    }

    function buildBackdrop(dotTex) {
      const rng = mulberry32(0x4e373435);
      const palette = [new T.Color(0xffd6a0), new T.Color(0xb4d1f8), new T.Color(0xd3d8e3)];
      const strata = [
        {fraction:0.18, radius:1250, spread:700, size:1.55, opacity:0.41},
        {fraction:0.32, radius:2250, spread:950, size:1.22, opacity:0.33},
        {fraction:0.50, radius:3950, spread:1550, size:0.93, opacity:0.27}
      ];
      for (const [i, layer] of strata.entries()) {
        const {fraction, radius, spread, size, opacity} = layer;
        starCloud(dotTex, "parallax-stars-" + i, Math.floor(C.fx.star_count * fraction), () => {
          const position = offsetPoint([0,0,0], sphereDirection(rng), radius + rng() * spread);
          const pick = rng(), tint = palette[pick < 0.19 ? 0 : pick < 0.53 ? 1 : 2].clone();
          return [position, tint.multiplyScalar(0.18 + 0.82 * rng() ** 2.3)];
        }, size, opacity).frustumCulled = false;
      }
    }

    function buildDeepSpace(dotTex) {
      const rng = mulberry32(0x4e373839);
      const planeVertex = `
        varying vec2 vUv;
        void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }
      `;
      function dustPlane(name, width, height, tint, opacity, seed) {
        const dust = new T.Mesh(track(new T.PlaneGeometry(width, height)), track(new T.ShaderMaterial({
          side:T.DoubleSide, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
          uniforms:{uTint:{value:new T.Color(tint)}, uOpacity:{value:opacity}, uSeed:{value:seed}},
          vertexShader:planeVertex,
          fragmentShader:`
            uniform vec3 uTint;
            uniform float uOpacity;
            uniform float uSeed;
            varying vec2 vUv;
            void main(){
              vec2 p=(vUv-.5)*2.0;
              float r=length(p);
              float falloff=exp(-3.8*r*r)*(1.0-smoothstep(.45,1.0,r));
              float filaments=.52+.24*sin(p.x*5.6+p.y*4.3+uSeed+sin(p.y*8.0))
                +.15*cos(p.y*10.7-p.x*6.2+uSeed*.7);
              gl_FragColor=vec4(uTint, uOpacity*falloff*filaments);
            }
          `
        })));
        dust.name = name;
        return dust;
      }
      function singularity(name, position, radius, warm, cold, tilt) {
        const hole = new T.Group();
        hole.name = name;
        hole.position.set(...position);
        hole.lookAt(0, 0, 0);
        const horizon = new T.Mesh(track(new T.SphereGeometry(radius, 28, 18)),
          track(new T.MeshBasicMaterial({color:0x000000, fog:false, toneMapped:false})));
        const disk = new T.Mesh(track(new T.PlaneGeometry(radius * 7.6, radius * 7.6)),
          track(new T.ShaderMaterial({
            side:T.DoubleSide, transparent:true, blending:T.AdditiveBlending, depthWrite:false,
            uniforms:{uWarm:{value:new T.Color(warm)}, uCold:{value:new T.Color(cold)},
              uOpacity:{value:0.23}, uTime:shaderTime},
            vertexShader:planeVertex,
            fragmentShader:`
              uniform vec3 uWarm;
              uniform vec3 uCold;
              uniform float uOpacity;
              uniform float uTime;
              varying vec2 vUv;
              void main(){
                vec2 p=(vUv-.5)*7.6;
                float a=atan(p.y,p.x), r=length(p)+.065*sin(a*3.0);
                float band=.64*exp(-pow((r-1.42)*2.3,2.0))+.28*exp(-pow((r-2.0)*1.24,2.0));
                float dust=.73+.16*sin(20.0*r-6.0*a+uTime*.36)+.11*cos(39.0*r-11.0*a);
                float doppler=.68+.31*cos(a-.8);
                float edge=smoothstep(.97,1.34,r)*(1.0-smoothstep(2.06,3.72,r));
                vec3 tint=mix(uCold,uWarm,1.0-smoothstep(1.25,2.5,r));
                gl_FragColor=vec4(tint,uOpacity*band*dust*doppler*edge);
              }
            `
          })));
        disk.rotation.set(1.12, 0.04, tilt);
        const lens = new T.Mesh(track(new T.PlaneGeometry(radius * 4, radius * 4)),
          track(new T.ShaderMaterial({
            side:T.DoubleSide, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
            uniforms:{uTint:{value:new T.Color(cold)}, uOpacity:{value:0.115}},
            vertexShader:planeVertex,
            fragmentShader:`
              uniform vec3 uTint;
              uniform float uOpacity;
              varying vec2 vUv;
              void main(){
                vec2 p=(vUv-.5)*4.0;
                float r=length(p);
                float rim=exp(-pow((r-1.08)*6.4,2.0))*smoothstep(.94,1.09,r);
                gl_FragColor=vec4(uTint,uOpacity*rim*(.58+.3*p.y)*(1.0-smoothstep(1.24,1.8,r)));
              }
            `
          })));
        lens.position.z = radius * 0.05;
        hole.add(horizon, disk, lens);
        spaceFxGroup.add(hole);
      }
      function planet(position, radius, color, tilt) {
        const world = new T.Group();
        world.name = "distant-planet";
        world.position.set(...position);
        world.lookAt(0, 0, 0);
        const tint = new T.Color(color);
        const globe = new T.Mesh(track(new T.SphereGeometry(radius, 28, 18)),
          track(new T.ShaderMaterial({
            uniforms:{uTint:{value:tint}},
            vertexShader:`
              varying vec3 vNormal;
              void main(){
                vNormal=normal;
                gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
              }
            `,
            fragmentShader:`
              uniform vec3 uTint;
              varying vec3 vNormal;
              void main(){
                vec3 n=normalize(vNormal);
                float sun=max(0.0,dot(n,normalize(vec3(-.8,.55,.36))));
                float rim=pow(1.0-max(n.z,0.0),3.4);
                float clouds=.92+.08*sin(n.y*23.0+sin(n.x*10.0));
                gl_FragColor=vec4(uTint*((.05+.19*sun)*clouds+rim*(.04+.14*sun)),1.0);
              }
            `
          })));
        const rings = new T.Mesh(track(new T.PlaneGeometry(radius * 5, radius * 5)),
          track(new T.ShaderMaterial({
            side:T.DoubleSide, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
            uniforms:{uTint:{value:tint}}, vertexShader:planeVertex,
            fragmentShader:`
              uniform vec3 uTint;
              varying vec2 vUv;
              void main(){
                float r=length((vUv-.5)*5.0);
                float band=smoothstep(1.3,1.55,r)*(1.0-smoothstep(2.05,2.45,r));
                float lanes=.62+.16*cos(52.0*r)+.15*cos(22.0*r);
                gl_FragColor=vec4(uTint, .145*band*lanes);
              }
            `
          })));
        rings.rotation.set(1.08, 0, tilt);
        world.add(globe, rings);
        spaceFxGroup.add(world);
      }

      function galaxy(position, tilt, color) {
        const tint = new T.Color(color);
        const stars = starCloud(dotTex, "spiral-galaxy", 350, i => {
          const radius = 4 + 130 * rng() ** 1.8;
          const angle = (i % 3) * 2.094 + 0.028 * radius + (rng() - 0.5) * (0.44 + 9 / radius);
          const height = (rng() - 0.5) * (7 + 0.05 * radius);
          const falloff = 1 - smooth01((radius - 22) / 112);
          const light = tint.clone().lerp(pearlColor, 0.32 * rng()).multiplyScalar(falloff * (0.4 + 0.6 * rng()));
          return [[Math.cos(angle) * radius, Math.sin(angle) * radius, height], light];
        }, 1.15, 0.31);
        stars.position.set(...position);
        stars.lookAt(0, 0, 0);
        stars.rotateZ(tilt);
        stars.rotateX(0.72);
        stars.add(dustPlane("galactic-dust", 345, 285, color, 0.17, rng() * 20));
      }

      function nebula(position, tilt, color) {
        const cloud = new T.Group();
        cloud.name = "nebula-cloud";
        cloud.position.set(...position);
        cloud.lookAt(0, 0, 0);
        for (let depth = 0; depth < 3; depth++) {
          const haze = dustPlane("nebula-haze", 840 + depth * 95, 360 + depth * 75, color, 0.07 - depth * 0.013, rng() * 20);
          haze.position.set(75 * depth, 28 * depth, -126 * depth);
          haze.rotation.set(0.14 * depth, 0.19 * depth, tilt);
          cloud.add(haze);
        }
        spaceFxGroup.add(cloud);
      }

      for (const {kind, direction, distance, name, radius, color, rim, tilt} of DEEP_SPACE) {
        const position = direction.map(axis => axis * distance);
        if (kind === "black-hole") singularity(name, position, radius, color, rim, tilt);
        else if (kind === "planet") planet(position, radius, color, tilt);
        else if (kind === "galaxy") galaxy(position, tilt, color);
        else nebula(position, tilt, color);
      }
    }

    function buildCore() {
      const rng = mulberry32(0x517cc1b7), steps = 48;
      const positions = new Float32Array(WEAVE_STRANDS * steps * 6);
      const colors = new Float32Array(positions.length);
      const up = new T.Vector3(0, 1, 0), axis = new T.Vector3(), rotation = new T.Quaternion();
      const point = new T.Vector3(), prior = new T.Vector3(), color = new T.Color();
      let index = 0;
      for (let strand = 0; strand < WEAVE_STRANDS; strand++) {
        const family = strand % 3, pole = family * 2 * Math.PI / 3 + (rng() - 0.5) * 1.6;
        axis.set(Math.cos(pole), 0.48 + rng() * 0.67, Math.sin(pole)).normalize();
        rotation.setFromUnitVectors(up, axis);
        const phase = 2 * Math.PI * rng(), ripple = 2 * Math.PI * rng();
        const major = 18 + rng() * 15, minor = 5 + rng() * 9;
        const twist = strand % 2 ? 3 : -3;
        const tone = family === 1 ? cyanColor : goldColor;
        for (let step = 0; step <= steps; step++) {
          const theta = step * 2 * Math.PI / steps;
          const curl = twist * theta + phase + 0.42 * Math.sin(2 * theta + ripple);
          const radius = major + minor * Math.cos(curl) + 2.8 * Math.sin(3 * theta + phase);
          point.set(radius * Math.cos(theta), minor * Math.sin(curl), radius * Math.sin(theta));
          point.applyQuaternion(rotation);
          if (step > 0) {
            prior.toArray(positions, index); point.toArray(positions, index + 3);
            const fiberLight = 0.18 + 0.52 * Math.pow(0.5 + 0.5 * Math.cos(2 * theta + phase), 3);
            color.copy(tone).multiplyScalar(fiberLight);
            color.toArray(colors, index); color.toArray(colors, index + 3);
            index += 6;
          }
          prior.copy(point);
        }
      }
      const geometry = track(new T.BufferGeometry());
      geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
      geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
      const material = track(new T.LineBasicMaterial({
        vertexColors:true, transparent:true, opacity:0.22, blending:T.AdditiveBlending, depthWrite:false
      }));
      const weave = new T.LineSegments(geometry, material);
      weave.name = "neural-core-weave";
      weave.rotation.set(0.28, 0, -0.14);
      graph.add(weave);
      return weave;
    }

    function buildSwarm(rows, profile) {
      const rng = mulberry32(0x4e373732);
      const countFor = n => profile === "the-swarm" ? 114 :
        profile === "combined" && n.origin === "homer" ? 12 : HUB_PARTICLES;
      const count = rows.reduce((sum, n) => sum + countFor(n), NEBULA_PARTICLES);
      const anchors = new Float32Array(count * 3), colors = new Float32Array(count * 3);
      const seeds = new Float32Array(count * 3), radii = new Float32Array(count);
      const sizes = new Float32Array(count), indices = new Float32Array(count);
      const nodeState = new Float32Array(rows.length * 2);
      const tints = rows.map(n => new T.Color(C.colors[n.color_role]));
      const palette = [cyanColor, violetColor, goldColor, new T.Color(C.colors["projection-teal"])];
      let i = 0;
      const seedParticle = (anchor, tint, radius, size, nodeIndex) => {
        anchors.set(anchor, i * 3);
        tint.toArray(colors, i * 3);
        seeds.set([rng() * Math.PI * 2, rng() * Math.PI * 2, rng()], i * 3);
        radii[i] = radius; sizes[i] = size; indices[i] = nodeIndex;
        i++;
      };
      rows.forEach((n, index) => {
        const anchor = model.points.get(n.id), r = nodeSize(n);
        for (let j = 0; j < countFor(n); j++) {
          const reach = r * (1.14 + 2.7 * Math.pow(rng(), 1.5));
          seedParticle(anchor, tints[index], reach, 1.5 + 4.5 * Math.pow(rng(), 2), index);
        }
      });
      for (let j = 0; j < NEBULA_PARTICLES; j++) {
        const y = 2 * rng() - 1, theta = rng() * Math.PI * 2, xy = Math.sqrt(1 - y * y);
        const shell = 36 + 190 * Math.cbrt(rng());
        const anchor = [shell * xy * Math.cos(theta), shell * y, shell * xy * Math.sin(theta)];
        const tint = palette[Math.floor(rng() * palette.length)];
        seedParticle(anchor, tint, 19 + 52 * rng(), 1.35 + 3.0 * Math.pow(rng(), 2), -1);
      }
      const geometry = track(new T.BufferGeometry());
      const anchor = new T.BufferAttribute(anchors, 3);
      geometry.setAttribute("position", anchor);
      geometry.setAttribute("aAnchor", anchor);
      geometry.setAttribute("aColor", new T.BufferAttribute(colors, 3));
      geometry.setAttribute("aSeed", new T.BufferAttribute(seeds, 3));
      geometry.setAttribute("aRadius", new T.BufferAttribute(radii, 1));
      geometry.setAttribute("aSize", new T.BufferAttribute(sizes, 1));
      geometry.setAttribute("aNodeIdx", new T.BufferAttribute(indices, 1));
      const uniforms = {
        uTime:shaderTime, uBurst:{value:0}, uNodeState:{value:nodeState}, uPixelScale:pixelScale, uFogDensity:fogDensity
      };
      const material = track(new T.ShaderMaterial({
        defines:{NODE_COUNT:rows.length}, uniforms, vertexShader:SWARM_VERT, fragmentShader:GLOW_FRAG,
        transparent:true, blending:T.AdditiveBlending, depthWrite:false
      }));
      const points = new T.Points(geometry, material);
      points.name = "particle-life";
      points.frustumCulled = false;
      graph.add(points);
      return {nodeState, burst:uniforms.uBurst};
    }

    function buildComets(cap, tint, name) {
      const count = cap * COMET_BEADS;
      const geometry = track(new T.BufferGeometry());
      const position = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
      const size = new T.BufferAttribute(new Float32Array(count), 1).setUsage(T.DynamicDrawUsage);
      const glow = new T.BufferAttribute(new Float32Array(count), 1).setUsage(T.DynamicDrawUsage);
      geometry.setAttribute("position", position);
      geometry.setAttribute("aSize", size);
      geometry.setAttribute("aGlow", glow);
      geometry.setDrawRange(0, 0);
      const material = track(new T.ShaderMaterial({
        uniforms:{uTint:{value:tint}, uFogDensity:fogDensity, uPixelScale:pixelScale},
        vertexShader:COMET_VERT, fragmentShader:GLOW_FRAG,
        transparent:true, blending:T.AdditiveBlending, depthWrite:false
      }));
      const points = new T.Points(geometry, material);
      points.name = name;
      points.frustumCulled = false;
      effects.add(points);
      return {geometry, position, size, glow};
    }

    function writeComet(layer, index, edge, t, gap) {
      for (let bead = 0; bead < COMET_BEADS; bead++) {
        const u = t - bead * gap;
        sampleFlatCurve(edge.ptsFlat, u, scratchB).toArray(layer.position.array, index * 3);
        const fade = 1 - bead / COMET_BEADS;
        layer.size.array[index] = 3.4 + 9.6 * fade;
        layer.glow.array[index] = u >= 0 ? 0.9 * fade : 0;
        index++;
      }
      return index;
    }

    function uploadComets(layer, count) {
      layer.geometry.setDrawRange(0, count);
      if (!count) return;
      layer.position.needsUpdate = layer.size.needsUpdate = layer.glow.needsUpdate = true;
    }

    function load(state) {
      if (model === state.g) return;
      clearModel(); packetPhase.clear(); hoverSince.clear();
      model = state.g; resources = new Set(); graph = new T.Group(); scene.add(graph);
      hitGroup = new T.Group();
      nodes = new Map(); edges = new Map(); shells = new Map();
      const {dotTex, glowTex} = makeTextures(T);
      track(dotTex); track(glowTex);
      buildBackdrop(dotTex);
      buildDeepSpace(dotTex);
      paintDefense = threeDefense(T, graph, track);
      coreWeave = buildCore();
      swarm = buildSwarm(state.scene.nodes, state.scene.profile);

      const globe = track(new T.SphereGeometry(1, 24, 16));
      const hitGeo = track(new T.SphereGeometry(1, 8, 6));
      const hitMat = track(new T.MeshBasicMaterial({visible:true}));
      const diamond = track(new T.EdgesGeometry(track(new T.OctahedronGeometry(1))));
      const warning = track(new T.EdgesGeometry(track(new T.TetrahedronGeometry(1))));
      const arrowGeo = track(new T.ConeGeometry(2.2, 6.5, 6));
      const segmentPoints = [];
      for (let i = 0; i < 72; i++) {
        if (i % 12 >= 5 && i % 12 !== 8) continue;
        for (const j of [i, i + 1]) {
          const angle = j * Math.PI / 36;
          segmentPoints.push(new T.Vector3(Math.cos(angle), Math.sin(angle), 0).multiplyScalar(1.025));
        }
      }
      const segmentGeo = track(new T.BufferGeometry().setFromPoints(segmentPoints));
      const circleGeo = track(new T.TorusGeometry(1, 0.009, 6, 72));
      const simple = (color, options = {}) => track(new T.MeshBasicMaterial({color, ...options}));

      for (const [index, n] of state.scene.nodes.entries()) {
        const color = C.colors[n.color_role], group = new T.Group(), r = nodeSize(n);
        const pos = vector(model.points.get(n.id));
        group.position.copy(pos);
        const baseColor = new T.Color(color);
        const material = track(new T.ShaderMaterial({
          uniforms:{
            uTint:{value:baseColor.clone()},
            uShellDark:{value:shellDark},
            uShellLight:{value:shellLight},
            uEnergy:{value:0.2}, uDim:{value:1.0}, uTime:shaderTime,
            uFogDensity:fogDensity, uVoid:{value:scene.fog.color}, uCore:{value:n.id === state.scene.root_id ? 1 : 0}
          },
          vertexShader:NODE_VERT,
          fragmentShader:NODE_FRAG
        }));
        const glyph = new T.Mesh(globe, material);
        glyph.scale.setScalar(r);
        group.add(glyph);
        const corona = [0.14, 0.07].map(opacity => new T.Sprite(track(new T.SpriteMaterial({
          map:glowTex, color:baseColor.clone(), transparent:true, opacity,
          blending:T.AdditiveBlending, depthWrite:false
        }))));
        group.add(...corona);
        const statusFrame = new T.LineSegments(warning, track(new T.LineBasicMaterial({
          color:baseColor, transparent:true, opacity:0.63, depthWrite:false
        })));
        statusFrame.scale.setScalar(r * 1.46);
        statusFrame.visible = false;
        group.add(statusFrame);
        graph.add(group);

        const hit = new T.Mesh(hitGeo, hitMat);
        hit.position.copy(pos);
        hit.userData = {nodeId:n.id};
        hitGroup.add(hit);

        const h = hash32(n.id);
        nodes.set(n.id, {
          group, glyph, corona, statusFrame, material, hit, r, color, baseColor, index, diamond, warning,
          phi:(h / 4294967296) * Math.PI * 2, jitter:((h & 1023) / 1023 - 0.5) * 600,
          hitScreenRadius:14, sx:0, sy:0, depth:900
        });
      }

      for (const [id, b] of model.shells) {
        const ring = new T.Group();
        ring.name = "boundary:" + id;
        ring.visible = false;
        const rail = new T.Mesh(circleGeo, simple(0x354158, {transparent:true, opacity:0.7, depthWrite:false}));
        const segments = new T.LineSegments(segmentGeo, track(new T.LineBasicMaterial({
          color:b.color, transparent:true, opacity:0.68, depthWrite:false
        })));
        ring.add(rail, segments);
        ring.rotation.x = Math.PI / 2 + b.tilt;
        ring.position.copy(vector(b.center));
        ring.scale.setScalar(b.radius);
        graph.add(ring);
        shells.set(id, {ring, segments});
      }

      const upAxis = new T.Vector3(0, 1, 0);
      for (const e of state.scene.edges) {
        const pA = model.points.get(e.source), pB = model.points.get(e.target);
        const pC = arc(pA, pB, e.id);
        const a = vector(pA), c = vector(pC), b = vector(pB);
        const curve = new T.QuadraticBezierCurve3(a, c, b);
        const ptsVec = curve.getSpacedPoints(32);
        const ptsFlat = new Float32Array(ptsVec.length * 3);
        ptsVec.forEach((pt, idx) => { ptsFlat[idx * 3] = pt.x; ptsFlat[idx * 3 + 1] = pt.y; ptsFlat[idx * 3 + 2] = pt.z; });
        const frames = curve.computeFrenetFrames(32, false);
        const fiber = [];
        const fiberColors = new Float32Array(ptsVec.length * 6);
        const pairIndices = [];
        const phase = (hash32(e.id) % 360) * Math.PI / 180;
        ptsVec.forEach((point, i) => {
          const t = i / 32, twist = t * Math.PI * 7 + phase;
          const reach = 4.8 * Math.sin(Math.PI * t);
          fiber.push(point, point.clone()
            .addScaledVector(frames.normals[i], reach * Math.cos(twist))
            .addScaledVector(frames.binormals[i], reach * Math.sin(twist)));
          fiberColors.fill(1, i * 6, i * 6 + 3);
          fiberColors.fill(0.52 + 0.18 * Math.cos(twist), i * 6 + 3, i * 6 + 6);
          if (i < 32) pairIndices.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 3);
        });
        const fiberGeometry = track(new T.BufferGeometry().setFromPoints(fiber));
        fiberGeometry.setAttribute("color", new T.BufferAttribute(fiberColors, 3));
        fiberGeometry.setIndex(pairIndices);
        const idleTint = new T.Color(0x6685b5).lerp(nodes.get(e.source).baseColor, 0.32);
        const line = new T.LineSegments(fiberGeometry, track(new T.LineBasicMaterial({
          color:idleTint, vertexColors:true, transparent:true, opacity:0.52, depthWrite:false,
          blending:T.AdditiveBlending
        })));
        line.name = "braid:" + e.id;
        const sheath = new T.Mesh(
          track(new T.TubeGeometry(curve, 24, 0.42, 6, false)),
          track(new T.MeshBasicMaterial({
            color:0x00c8ff, transparent:true, opacity:0, blending:T.AdditiveBlending, depthWrite:false
          }))
        );
        sheath.visible = false;
        const arrow = new T.Mesh(arrowGeo, simple(0x7884ab, {transparent:true, opacity:0.75}));
        arrow.position.copy(curve.getPoint(0.62));
        arrow.quaternion.setFromUnitVectors(upAxis, curve.getTangent(0.62).normalize());
        graph.add(line, sheath, arrow);
        edges.set(e.id, {a, b, line, sheath, arrow, ptsFlat, idleTint, source:e.source, target:e.target});
      }

      effects = new T.Group(); graph.add(effects);
      sparksMesh = track(new T.InstancedMesh(globe, simple(0xf5dc9c), C.limits.spark_cap));
      sparksMesh.frustumCulled = false; effects.add(sparksMesh);

      packets = buildComets(C.limits.packet_cap, cyanColor, "live-comets");
      demoPackets = buildComets(C.fx.demo_packet_cap, violetColor, "demo-comets");

      rings = Array.from({length:C.fx.ripple_cap}, () => {
        const ring = new T.Mesh(circleGeo, simple(0x00c8ff, {
          transparent:true, blending:T.AdditiveBlending, depthWrite:false
        }));
        ring.visible = false;
        effects.add(ring);
        return ring;
      });
    }

    function resize() {
      width = Math.max(1, canvas.clientWidth); height = Math.max(1, canvas.clientHeight);
      camera.aspect = width / height; camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      pixelScale.value = height * renderer.getPixelRatio();
      if (composer) {
        try { composer.setSize(width, height); } catch { direct(); }
      }
    }

    function take(next) {
      if (owner === next) return;
      clearVelocity(controls); owner = next;
      controls.enabled = next === "manual";
      controls.enableDamping = next === "manual" && damping;
    }

    function cancel() {
      const hadAuto = owner !== "manual" || frameGoal !== null || fly !== null || resume !== null;
      frameGoal = fly = resume = null;
      take("manual");
      if (hadAuto) clearVelocity(controls);
    }

    function frame(ids, g, full, at, animate) {
      cancel();
      const points = ids.map(id => vector(g.points.get(id)));
      const center = new T.Vector3();
      for (const p of points) center.add(p);
      if (points.length) center.divideScalar(points.length);
      if (full && ids.length === g.points.size) center.copy(vector(g.points.get(g.rootId)));
      let radius = 24;
      for (const p of points) radius = Math.max(radius, p.distanceTo(center) + 16);
      const fill = full ? 0.792 : 0.90;
      const limiting = Math.atan(Math.tan(rad(21)) * Math.min(1, camera.aspect) * fill);
      const distance = radius / Math.sin(limiting);
      if (full) {
        fullDistance = distance; fullCenter = center.clone();
        controls.maxDistance = distance * 1.6; controls.minDistance = 21;
        focusDistance = distance; azimuth = ORBIT_YAW; elevation = ORBIT_PITCH; phase = 0;
      }
      const offset = full ? orbitPose(T, new T.Vector3(), 1, 0, azimuth, elevation) :
        camera.position.clone().sub(controls.target);
      if (offset.lengthSq() < 1e-4) offset.set(0.6, 0.37, 1);
      const end = offset.normalize().multiplyScalar(distance).add(center);
      if (animate) {
        take("frame");
        frameGoal = {at, duration:C.fx.fit_ms, from:camera.position.clone(), look:controls.target.clone(), end, center};
      } else {
        camera.position.copy(end); controls.target.copy(center); camera.lookAt(center); controls.update();
      }
    }

    function focusNode(id, g, at, animate, drawerShiftPx = 0) {
      cancel();
      const pt = g.points.get(id);
      if (!pt) return;
      const nodePos = vector(pt);
      const r = nodes?.get(id)?.r ?? 10;
      const dist = clamp(Math.max(18 * r, 260), controls.minDistance, 0.72 * fullDistance);
      const curDir = camera.position.clone().sub(controls.target);
      if (curDir.lengthSq() < 1e-4) curDir.set(0.6, 0.37, 1);
      curDir.normalize();
      const outDir = nodePos.length() > 4 ? nodePos.clone().normalize() : curDir.clone();
      const dir = curDir.multiplyScalar(0.65).add(outDir.multiplyScalar(0.35)).normalize();
      const forward = dir.clone().negate();
      const right = new T.Vector3().crossVectors(forward, new T.Vector3(0, 1, 0));
      if (right.lengthSq() > 1e-4) right.normalize();
      const worldPerPx = (2 * dist * Math.tan(rad(21))) / Math.max(1, height);
      const target = nodePos.clone().addScaledVector(right, (drawerShiftPx / 2) * worldPerPx);
      const end = target.clone().addScaledVector(dir, dist);
      if (animate) {
        take("frame");
        frameGoal = {at, duration:C.fx.fly_ms, from:camera.position.clone(), look:controls.target.clone(), end, center:target};
      } else {
        camera.position.copy(end); controls.target.copy(target); camera.lookAt(target); controls.update();
      }
    }

    function panXZ(x, z, at, animate) {
      cancel();
      const offset = camera.position.clone().sub(controls.target);
      const center = new T.Vector3(x, controls.target.y, z);
      const end = center.clone().add(offset);
      if (animate) {
        take("frame");
        frameGoal = {at, duration:C.fx.fly_ms, from:camera.position.clone(), look:controls.target.clone(), end, center};
      } else {
        camera.position.copy(end); controls.target.copy(center); camera.lookAt(center); controls.update();
      }
    }

    function moveCamera(state, at, dt) {
      if (frameGoal) {
        const {from, look, end, center, at:start, duration} = frameGoal;
        const t = ease(clamp((at - start) / duration, 0, 1));
        camera.position.copy(from).lerp(end, t);
        controls.target.copy(look).lerp(center, t); camera.lookAt(controls.target);
        if (t === 1) { frameGoal = null; take("manual"); }
        return;
      }
      const tour = state.tour;
      if (tour.state !== "orbit" && tour.state !== "fly") {
        take("manual");
        if (controls.enabled) controls.update();
        return;
      }
      if (owner === "manual") {
        const offset = camera.position.clone().sub(controls.target);
        focusDistance = clamp(offset.length(), fullDistance * 0.72, fullDistance * 1.5);
        azimuth = Math.atan2(offset.x, offset.z);
        elevation = clamp(Math.asin(offset.y / Math.max(1, offset.length())), -0.6, 0.6);
        phase = 0;
        resume = {at, position:camera.position.clone(), target:controls.target.clone()};
      }
      take("tour");
      phase += dt;
      const orbit = orbitPose(T, fullCenter, focusDistance, phase, azimuth, elevation);
      if (tour.state === "fly") {
        if (!fly) fly = {from:camera.position.clone(), look:controls.target.clone(), point:vector(model.points.get(tour.target))};
        const t = clamp((at - tour.start) / C.limits.tour_fly_ms, 0, 1);
        const fromTarget = fly.from.clone().sub(fly.point);
        const perpendicular = new T.Vector3(0, 1, 0).cross(fromTarget).normalize();
        const near = fly.point.clone().addScaledVector(fromTarget.normalize(), 70).addScaledVector(perpendicular, 55);
        const path = fly.from.clone().lerp(near, ease(Math.min(1, t * 2))).lerp(orbit, ease(Math.max(0, t * 2 - 1)));
        const minimum = 2 * (nodes.get(tour.target)?.r ?? 14);
        if (path.distanceTo(fly.point) < minimum) {
          const away = path.sub(fly.point);
          if (away.lengthSq() < 0.001) away.set(0, 1, 0);
          path.copy(fly.point.clone().addScaledVector(away.normalize(), minimum));
        }
        camera.position.copy(path);
        controls.target.copy(fly.look).lerp(fly.point, ease(Math.min(1, t * 2))).lerp(fullCenter, ease(Math.max(0, t * 2 - 1)));
      } else {
        fly = null;
        const t = resume ? ease(clamp((at - resume.at) / 900, 0, 1)) : 1;
        camera.position.copy(resume ? resume.position.clone().lerp(orbit, t) : orbit);
        controls.target.copy(resume ? resume.target.clone().lerp(fullCenter, t) : fullCenter);
        if (t === 1) resume = null;
      }
      camera.lookAt(controls.target);
    }

    const screenPos = (pos3, rWorld = 8) => {
      scratchProj.copy(pos3).applyMatrix4(camera.matrixWorldInverse);
      const depth = -scratchProj.z;
      scratchProj.applyMatrix4(camera.projectionMatrix);
      const pxR = depth > camera.near ? (rWorld * height) / (2 * Math.tan(rad(21)) * depth) : rWorld;
      return [(scratchProj.x + 1) * width / 2, (1 - scratchProj.y) * height / 2, scratchProj.z, depth, pxR];
    };

    function pick(localX, localY) {
      if (!hitGroup || !nodes) return null;
      ndc.set((2 * localX) / Math.max(1, width) - 1, 1 - (2 * localY) / Math.max(1, height));
      raycaster.setFromCamera(ndc, camera);
      const activeHits = [];
      for (const item of nodes.values()) if (item.hit.visible) activeHits.push(item.hit);
      const intersections = raycaster.intersectObjects(activeHits, false);
      if (!intersections.length) return null;
      let bestId = null, bestScore = Infinity, bestDist = Infinity;
      for (const hit of intersections) {
        const id = hit.object.userData.nodeId, item = nodes.get(id);
        const normDist = Math.hypot(localX - item.sx, localY - item.sy) / Math.max(1, item.hitScreenRadius);
        if (normDist < bestScore - 1e-4 || (Math.abs(normDist - bestScore) <= 1e-4 && hit.distance < bestDist)) {
          bestScore = normDist; bestDist = hit.distance; bestId = id;
        }
      }
      return bestId;
    }

    function draw(state, at, reserved = []) {
      load(state);
      spaceFxGroup.visible = state.spaceFx;
      paintDefense(state.spaceFx ? state.intruders ?? [] : []);
      const dt = last ? clamp(at - last, 0, 100) : 0; last = at;
      damping = state.moving;
      controls.enableDamping = owner === "manual" && damping;
      moveCamera(state, at, dt); camera.updateMatrixWorld();

      if (state.moving && wasMoving) motionTime += dt / 1000;
      wasMoving = state.moving;
      shaderTime.value = motionTime;
      const burst = state.moving && state.demo?.mode === "BURST" ?
        Math.exp(-0.62 * (at - state.demo.lastBurst) / 1000) : 0;
      swarm.burst.value = burst;
      const drawn = new Set(state.nodes.map(n => n.id));
      coreWeave.visible = drawn.has(model.rootId);
      const breath = 0.5 + 0.5 * Math.sin(motionTime * 1.25);
      coreWeave.scale.setScalar(0.95 + 0.12 * breath + 0.08 * burst);
      coreWeave.rotation.set(0.28 + 0.22 * Math.sin(motionTime * 0.31), 0.26 * motionTime,
        -0.14 + 0.15 * Math.sin(motionTime * 0.63));
      coreWeave.material.opacity = 0.18 + 0.08 * breath + 0.12 * burst;

      const selectedEdges = new Set(state.edges.map(e => e.id));
      const related = new Set();
      if (state.selected) {
        related.add(state.selected);
        for (const e of state.edges) {
          if (e.source === state.selected) related.add(e.target);
          if (e.target === state.selected) related.add(e.source);
        }
        for (const id of state.traceNodes ?? []) related.add(id);
      }

      const sectorAct = new Map();
      for (const n of state.nodes) {
        const aLive = current(n, state.now) && n.status !== U ? n.pulse_intensity / 100 : 0;
        const aDemo = state.demo ? state.demo.nodeEnergy(n.id, at) : 0;
        const cur = sectorAct.get(n.sector) ?? 0;
        if (Math.max(aLive, aDemo) > cur) sectorAct.set(n.sector, Math.max(aLive, aDemo));
      }

      const projections = new Map();
      const tan21 = Math.tan(rad(21));
      for (const n of state.scene.nodes) {
        const item = nodes.get(n.id), {group, glyph, corona, statusFrame, material, hit, r, index} = item;
        group.visible = drawn.has(n.id);
        hit.visible = group.visible;
        if (!group.visible) {
          swarm.nodeState[index * 2 + 1] = 0;
          continue;
        }

        const life = current(n, state.now), health = life ? n.status : U;
        statusFrame.visible = health === "crit" || health === "warn";
        if (statusFrame.visible) statusFrame.geometry = health === "crit" ? item.diamond : item.warning;

        if (state.hover === n.id) {
          if (!hoverSince.has(n.id)) hoverSince.set(n.id, at);
        } else hoverSince.delete(n.id);
        const hoverBoost = hoverSince.has(n.id) ? 0.28 * clamp((at - hoverSince.get(n.id)) / C.fx.hover_ms, 0, 1) : 0;

        const surge = state.events.find(ev => ev.id === n.id);
        const aLive = life && health !== U ? (surge?.strength ?? n.pulse_intensity) / 100 : 0;
        const aDemo = state.demo ? state.demo.nodeEnergy(n.id, at) : 0;
        const secBoost = (sectorAct.get(n.sector) ?? 0) * 0.16;
        const a = clamp(Math.max(aLive, aDemo) + secBoost + hoverBoost, 0, 1.35);

        const period = Math.max(2000, 3400 - 1400 * Math.min(1, a) + item.jitter);
        const b = state.moving ? smooth01(0.5 + 0.5 * Math.sin((2 * Math.PI * at) / period + item.phi)) : 0.5;
        const scaleMult = 1 + (0.045 + 0.09 * Math.min(1, a)) * (2 * b - 1);
        glyph.scale.setScalar(r * scaleMult);

        const emphasis = n.id === state.selected || state.highlight.has(n.id);
        const dimmed = Boolean(state.selected && !related.has(n.id) && !state.highlight.has(n.id));
        const dimFactor = dimmed ? C.fx.dim : 1.0;
        swarm.nodeState[index * 2] = clamp(0.12 + 0.80 * a + (emphasis ? 0.19 : 0), 0, 1.3);
        swarm.nodeState[index * 2 + 1] = dimFactor;

        const tint = material.uniforms.uTint.value;
        if (health === "crit") tint.set(C.colors["boundary-crimson"]);
        else if (health === "warn") tint.set(C.colors["governance-amber"]);
        else if (aDemo > aLive + 0.06) tint.copy(item.baseColor).lerp(violetColor, clamp(aDemo * 0.7, 0, 0.7));
        else tint.copy(item.baseColor);

        material.uniforms.uEnergy.value = clamp(0.22 + 0.52 * a + 0.20 * (0.35 + a) * b + (emphasis ? 0.32 : 0), 0, 1.25);
        material.uniforms.uDim.value = dimFactor;

        const beacon = state.beacons.get(n.id);
        const elapsed = beacon === undefined ? Infinity : at - beacon;
        const urgentBlink = state.moving && elapsed < 2000 && (health === "warn" || health === "crit");
        if (statusFrame.visible) statusFrame.material.color.copy(tint);
        const haloScale = r * (2.8 + 0.65 * a + 0.5 * b);
        const baseHaloOp = emphasis ? 0.29 : urgentBlink ? 0.22 + 0.08 * Math.cos(elapsed * Math.PI / 500) :
          0.14 + 0.12 * a + 0.05 * b;
        const haloOp = baseHaloOp * (dimmed ? 0.28 : 1);
        corona[0].scale.setScalar(haloScale);
        corona[0].material.color.copy(tint);
        corona[0].material.opacity = haloOp;
        corona[1].scale.setScalar(1.94 * haloScale);
        corona[1].material.color.copy(tint);
        corona[1].material.opacity = 0.42 * haloOp;

        const p = screenPos(group.position, r);
        item.sx = p[0]; item.sy = p[1]; item.depth = p[3];
        if (p[3] > camera.near) {
          const hitWorld = Math.max(1.6 * r, (C.fx.hit_px * p[3] * 2 * tan21) / Math.max(1, height));
          hit.scale.setScalar(hitWorld);
          item.hitScreenRadius = (hitWorld * height) / (2 * tan21 * p[3]);
        } else {
          hit.visible = false;
        }
        if (p[2] > -1 && p[2] < 1) projections.set(n, p);
      }
      hitGroup.updateMatrixWorld(true);

      const liveEdgeMap = new Map();
      for (const e of state.edges) if (eligibleEdge(e, state.now)) liveEdgeMap.set(e.id, e);
      for (const [id, e] of edges) {
        const vis = selectedEdges.has(id);
        e.line.visible = e.arrow.visible = vis;
        if (!vis) { e.sheath.visible = false; continue; }
        const isTrace = state.traceLinks.has(id);
        const isIn = state.selected && e.target === state.selected;
        const isOut = state.selected && e.source === state.selected;
        const liveRow = liveEdgeMap.get(id);
        const eLive = liveRow ? 0.35 + Math.min(0.35, liveRow.rate_per_minute / 60) : 0;
        const eDemo = state.demo ? state.demo.edgeEnergy(id, at) : 0;
        const eHigh = isTrace || isIn || isOut ? 0.82 : 0;
        const energy = Math.max(eLive, eDemo, eHigh);
        const dimmed = Boolean(state.selected && !isIn && !isOut && !isTrace);

        const col = isTrace ? goldColor : isIn ? cyanColor : isOut ? violetColor :
          eLive >= eDemo && eLive > 0 ? cyanColor : eDemo > 0.02 ? violetColor : null;
        e.line.material.color.copy(col ?? e.idleTint);
        e.line.material.opacity = dimmed ? 0.07 : 0.52 + 0.34 * energy;
        e.arrow.material.color.setHex(col ? col.getHex() : 0x7884ab);
        e.arrow.material.opacity = dimmed ? 0.10 : 0.65 + 0.30 * energy;
        e.sheath.visible = !dimmed && energy > 0.02;
        if (e.sheath.visible) {
          e.sheath.material.color.copy(col ?? cyanColor);
          e.sheath.material.opacity = 0.10 + 0.55 * energy;
        }
      }

      for (const [id, b] of shells) {
        b.ring.visible = state.visibleBoundaries.has(id);
        b.segments.material.opacity = id === state.focusedShell ? 0.95 : 0.68;
      }

      effects.visible = state.moving;
      if (state.moving) {
        const visibleSparks = sparks(state.nodes, state.now);
        sparksMesh.count = visibleSparks.length;
        visibleSparks.forEach(([n, i], index) => {
          const item = nodes.get(n.id), theta = at / 600 + i * 1.21, radius = item.r + 7 + i;
          dummy.position.copy(item.group.position).add(scratchA.set(
            Math.cos(theta) * radius, Math.sin(theta * 1.7) * radius * 0.55, Math.sin(theta) * radius
          ));
          dummy.scale.setScalar(1.65); dummy.updateMatrix(); sparksMesh.setMatrixAt(index, dummy.matrix);
        });
        sparksMesh.instanceMatrix.needsUpdate = true;

        const allRipples = [
          ...state.events.map(ev => ({id:ev.id, start:ev.start, color:0x00c8ff})),
          ...(state.demo ? state.demo.ripples(at).map(rp => ({id:rp.id, start:rp.start, color:0x6e3bff})) : [])
        ].slice(-C.fx.ripple_cap);
        rings.forEach((mesh, i) => {
          const rp = allRipples[i];
          mesh.visible = Boolean(rp && drawn.has(rp.id));
          if (!mesh.visible) return;
          const item = nodes.get(rp.id), t = clamp((at - rp.start) / 1500, 0, 1);
          mesh.position.copy(item.group.position); mesh.rotation.x = Math.PI / 2 + rad(28);
          mesh.scale.setScalar(item.r + 6 + t * 43);
          mesh.material.color.setHex(rp.color);
          mesh.material.opacity = (1 - t) * 0.7;
        });

        const effectsByNode = new Map(state.events.map(event => [event.id, event]));
        const segments = new Map();
        const liveEdges = [...liveEdgeMap.values()];
        for (const e of liveEdges) {
          const edge = edges.get(e.id), a = screenPos(edge.a), b = screenPos(edge.b);
          const length = Math.hypot(a[0] - b[0], a[1] - b[1]);
          if (a[3] <= camera.near || b[3] <= camera.near || !Number.isFinite(length) || length < 24) continue;
          const p = ((packetPhase.get(e.id) ?? 0) + dt * 0.06 / length) % 1;
          packetPhase.set(e.id, p); segments.set(e.id, {length, phase:p});
        }
        const visiblePackets = allocation(liveEdges, C.limits.packet_cap, e => {
          const segment = segments.get(e.id);
          if (!segment) return 0;
          const surge = effectsByNode.has(e.source) || effectsByNode.has(e.target);
          return Math.min(C.limits.packets_per_edge, Math.floor(segment.length / 24),
            surge ? 3 : Math.ceil(e.rate_per_minute / 12));
        });
        const counts = new Map();
        for (const [e] of visiblePackets) counts.set(e.id, (counts.get(e.id) ?? 0) + 1);
        let liveBeads = 0, demoBeads = 0;
        for (const [e, i] of visiblePackets) {
          const edge = edges.get(e.id), segment = segments.get(e.id);
          const t = (segment.phase + i / counts.get(e.id)) % 1;
          liveBeads = writeComet(packets, liveBeads, edge, t, Math.min(0.04, 6 / segment.length));
        }
        uploadComets(packets, liveBeads);

        for (const pkt of state.demo?.packets(at) ?? []) {
          if (selectedEdges.has(pkt.edgeId))
            demoBeads = writeComet(demoPackets, demoBeads, edges.get(pkt.edgeId), pkt.t, 0.033);
        }
        uploadComets(demoPackets, demoBeads);
      }

      if (composer) {
        try { composer.render(); } catch { direct(); renderer.render(scene, camera); }
      } else renderer.render(scene, camera);

      const camDist = camera.position.distanceTo(controls.target);
      const zoom = camDist / Math.max(1, fullDistance);
      const screenLookup = pt3 => screenPos(scratchA.set(pt3[0], pt3[1], pt3[2]), 10);
      overlay.update(state, screenLookup, width, height, zoom, reserved, at, false);
      return projections;
    }

    return {
      resize, frame, focusNode, panXZ, draw, pick, cancel, direct,
      screen(pt3) { return screenPos(scratchA.set(pt3[0], pt3[1], pt3[2]), 10); },
      cameraInfo() {
        return {
          distance:camera.position.distanceTo(controls.target), fullDistance, aspect:camera.aspect,
          camX:camera.position.x, camY:camera.position.y, camZ:camera.position.z,
          targetX:controls.target.x, targetY:controls.target.y, targetZ:controls.target.z
        };
      },
      get bloom() { return composer !== null; },
      get framing() { return !!frameGoal; },
      stopDamping() { clearVelocity(controls); controls.enableDamping = false; },
      navigate(key) {
        cancel();
        if (key === "+" || key === "-") {
          const v = camera.position.clone().sub(controls.target);
          const distance = clamp(v.length() * (key === "+" ? 0.84 : 1.19), controls.minDistance, controls.maxDistance);
          camera.position.copy(controls.target).add(v.setLength(distance));
          controls.update();
        }
      },
      dispose() { controls.dispose(); direct(); clearModel(); renderer.dispose(); }
    };
  }
  return {resolveBundle, clearVelocity, orbitPose, createOverlay, createMinimap, drawPlainDefense, drawPlainSky, plain, three};
})();

function start(root, initial, plain, hooks) {
  const $ = id => root.querySelector("#" + id);
  const lifetime = new AbortController();
  const listen = (target, type, fn) => target.addEventListener(type, fn, {signal:lifetime.signal});
  let lastMode = "plain";
  const graph = $("graph"), diagram = $("diagram"), labels = $("labels"), minimapEl = $("minimap");
  $("index").hidden = true;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const overlay = Drawing.createOverlay(labels), minimap = Drawing.createMinimap(minimapEl);
  const plainSky = $("plain-sky");
  Drawing.drawPlainSky(plainSky);
  const flat = Drawing.plain(diagram, overlay), tour = new Tour(), arrivals = new Arrivals(), demo = new DemoFlow();
  let canvas = $("canvas"), gpu = null, scene = null, g = null, profile = "the-swarm", view = "plain";
  let want3D = !plain, failed = false, paused = false;
  let chosen = null, shell = null, focus = null, hover = null, pin = null, opener = null, spotlight = false;
  let activeConsole = null, activeGroup = null, events = [], dirty = true;
  let labelsEnabled = true, shellsVisible = false, boundaryPreview = null;
  const consoleTriggers = ["console-toggle", "ticker-expand", "ticker-collapse"].map($);
  const flashes = new Flashes(), urgentSeen = new Map(), beacons = new Map();
  let deadline = 0, frameId = 0, idle = 0;
  let ageTimer = 0, stats = null, totalFrames = 0, maxElapsed = 0, seenMono = 0, seenWall = 0, seenUTC = 0;
  let projected = new Map(), press = null, hold = false, traceCursor = {in:0, out:0};
  let nodeButtons = new Map(), boundaryButtons = new Map(), inspectorBoundaryButton = null;
  let demoCounts = {INGEST:0, ROUTE:0, RUN:0, VERIFY:0, SHIP:0}, lastDemoEvent = null;

  const drill = new DefenseDrill();
  let spaceFx = true;
  const allowedMotion = () => !paused && !reduced.matches && !document.hidden;
  const liveTime = () => {
    maxElapsed = Math.max(maxElapsed, performance.now() - seenMono, Date.now() - seenWall, 0);
    return seenUTC + maxElapsed;
  };
  function fragment() {
    const match = /^#(the-swarm)(?::([a-z][a-z0-9-]{0,31}))?$/.exec(location.hash);
    return match ? {profile:match[1], id:match[2] ?? null} : null;
  }
  function historyState(push = false) {
    const part = "#" + profile + (chosen || shell ? ":" + (chosen ?? shell) : "");
    const url = location.pathname + location.search + part;
    if (url !== location.pathname + location.search + location.hash) {
      if (push) history.pushState(null, "", url); else history.replaceState(null, "", url);
    }
  }
  function setStatus(text) { $("scene-message").textContent = text; }

  function demoUI() {
    const on = demo.enabled, motionOk = allowedMotion();
    $("demo-toggle").setAttribute("aria-pressed", String(on));
    $("demo-toggle").textContent = on ? "DEMO FLOW" : "LIVE ONLY";
    $("burst").disabled = !on;
    const badge = $("demo-badge");
    badge.setAttribute("class", on ? "demo-on" : "live-only");
    badge.textContent = on ? ("DEMO FLOW · simulated activity" + (motionOk ? "" : " · paused")) : "LIVE ONLY";
  }

  function setHidden(el, flag) {
    if (!el) return;
    el.hidden = flag;
    if (typeof el.toggleAttribute === "function") el.toggleAttribute("hidden", flag);
  }
  const hudPanels = ["header", "index", "inspector", "console", "map-frame", "pipeline"];
  const panelMinimizers = [["header", "header"], ["map", "map-frame"], ["pipeline", "pipeline"], ["overlay", "overlay"]];
  const trayPanels = ["index", "inspector", "map", "overlay", "console"];
  let zen = null;
  const minimized = new Set();
  function hudUI() {
    setHidden($("overlay"), Boolean(zen) || $("pipeline").hidden || minimized.has("overlay"));
    setHidden(minimapEl, $("map-frame").hidden);
    for (const id of [...trayPanels, "header", "pipeline"]) {
      setHidden($(id + "-restore"), Boolean(zen) || !minimized.has(id));
    }
    setHidden($("hud-restore-tray"), Boolean(zen) || !trayPanels.some(id => minimized.has(id)));
    $("zen-toggle").setAttribute("aria-pressed", String(Boolean(zen)));
    setHidden($("zen-restore"), !zen);
    $("index-toggle").setAttribute("aria-expanded", String(!$("index").hidden));
    consoleUI();
  }
  function minimizePanel(id, panel, hidden) {
    if (hidden) minimized.add(id); else minimized.delete(id);
    if (id === "header" && hidden) $("more").open = false;
    setHidden($(panel), hidden);
    hudUI();
    const focusId = hidden ? id + "-restore" :
      id === "overlay" && $("overlay").hidden ? "pipeline-restore" : id + "-min";
    $(focusId).focus();
    invalidate();
  }
  function toggleZen() {
    const previous = zen;
    if (previous) {
      zen = null;
      for (const [id, hidden] of previous.panels) setHidden($(id), hidden);
      if (!chosen && !shell) setHidden($("inspector"), true);
    } else {
      zen = {panels:hudPanels.map(id => [id, $(id).hidden]), focus:document.activeElement};
      for (const id of hudPanels) setHidden($(id), true);
    }
    $("console").inert = $("console").hidden;
    hudUI();
    setHidden(labels, !scene || Boolean(zen));
    if (!previous) $("zen-restore").focus({preventScroll:true});
    else if (previous.focus?.isConnected) previous.focus.focus();
    else graph.focus();
    invalidate();
  }

  function defenseUI() {
    setHidden(plainSky, view !== "plain" || !spaceFx);
    const enabled = spaceFx && allowedMotion();
    if (!enabled) drill.clear();
    $("space-fx-toggle").setAttribute("aria-pressed", String(spaceFx));
    const label = spaceFx ? "Space FX: On" : "Space FX: Off";
    if ($("space-fx-toggle").textContent !== label) $("space-fx-toggle").textContent = label;
    for (const id of ["attack-btn", "raid-btn"]) $(id).disabled = !scene || !enabled || Boolean(drill.wave);
    const status = $("threat-status"), wave = drill.wave;
    setHidden(status, !enabled || !wave);
    const text = !enabled || !wave ? "" : wave.logged ? "THREAT NEUTRALIZED · DEMO" :
      wave.mode === "raid" ? "RIVAL SWARM RAID (" + wave.intruders.length + ") · ENGAGING COUNTERMEASURES" :
        "PERIMETER SHIELD · INTERCEPTING SIMULATED INTRUSION";
    if (status.textContent !== text) {
      status.textContent = text;
      status.setAttribute("class", wave?.logged ? "threat-neutralized" : "threat-active");
    }
  }
  function triggerAttack(mode) {
    if (!scene || scene.nodes.length < 2 || !spaceFx || !allowedMotion() || !drill.start(mode, performance.now(), scene, g)) return false;
    defenseUI(); invalidate();
    return true;
  }
  function toggleSpace() {
    spaceFx = !spaceFx;
    defenseUI(); invalidate();
  }

  function rendererUI() {
    setHidden(canvas, view === "plain"); setHidden(diagram, view === "3d");
    setHidden(labels, !scene || Boolean(zen));
    $("mode").textContent = view === "plain" ? "3D" : "Plain";
    $("mode").disabled = failed || !scene?.nodes.length;
    $("autopilot").disabled = view === "plain";
    $("autopilot").setAttribute("aria-pressed", String(view === "3d" && tour.enabled));
    $("motion").setAttribute("aria-pressed", String(paused || reduced.matches));
    $("motion").textContent = paused || reduced.matches ? "Resume Motion" : "Pause Motion";
    $("labels-toggle").setAttribute("aria-pressed", String(labelsEnabled));
    $("labels-toggle").textContent = labelsEnabled ? "Labels: On" : "Labels: Off";
    $("boundaries-toggle").setAttribute("aria-pressed", String(shellsVisible));
    $("boundaries-toggle").textContent = shellsVisible ? "Boundaries: On" : "Boundaries: Off";
    demoUI(); defenseUI(); hudUI();
    if (lastMode !== view) { lastMode = view; hooks.mode(view); }
  }

  function rowsVisible() {
    return scene ? filtered(scene, $("search").value, $("sector").value, $("domain").value, $("preset").value) : [];
  }
  function byId(id) { return scene?.nodes.find(n => n.id === id); }

  function reservedRects() {
    const rects = [], bounds = graph.getBoundingClientRect();
    for (const id of ["overlay", "map-frame", "header-restore"]) {
      const panel = $(id);
      if (panel.hidden || !panel.offsetWidth) continue;
      const rect = panel.getBoundingClientRect();
      rects.push([rect.left - bounds.left - 4, rect.top - bounds.top - 4,
                  rect.right - bounds.left + 4, rect.bottom - bounds.top + 4]);
    }
    for (const panel of [$("index"), $("inspector"), $("console")]) {
      if (panel.hidden || !panel.offsetWidth) continue;
      const {offsetLeft:x, offsetTop:y, offsetWidth:w, offsetHeight:h} = panel;
      rects.push([x - 4, y - 4, x + w + 4, y + h + 4]);
    }
    return rects;
  }

  function updateTicker(now) {
    if (!scene) return;
    const due = demo.drain();
    for (const item of due) {
      demoCounts[item.stage] = (demoCounts[item.stage] ?? 0) + 1;
      lastDemoEvent = item;
    }
    const p = pipeline(scene, now);
    const stages = [
      ["INGEST", p.ingest, ""],
      ["ROUTE", p.route, "/m"],
      ["RUN", p.run, ""],
      ["VERIFY", p.verify, ""],
      ["SHIP", p.ship, ""]
    ];
    const items = [];
    const lead = document.createElement("span");
    lead.setAttribute("class", "pipe-lead");
    lead.textContent = "> PIPELINE";
    items.push(lead);
    for (const [name, val, unit] of stages) {
      const cell = document.createElement("span");
      cell.setAttribute("class", "pipe-stage");
      const lbl = document.createElement("span");
      lbl.textContent = name;
      const vSpan = document.createElement("span");
      vSpan.setAttribute("class", "pipe-val");
      vSpan.textContent = val === null ? "—" : String(val) + unit;
      cell.append(lbl, vSpan);
      const dCount = demo.enabled ? (demoCounts[name] ?? 0) : 0;
      if (dCount > 0) {
        const dSpan = document.createElement("span");
        dSpan.setAttribute("class", "pipe-demo");
        dSpan.textContent = "+" + dCount + " DEMO";
        cell.append(dSpan);
      }
      items.push(cell);
    }
    const evSpan = document.createElement("span");
    if (p.latest) {
      evSpan.setAttribute("class", "pipe-event");
      const label = byId(p.latest.nodeId)?.short_label ?? p.latest.nodeId;
      evSpan.textContent = "LIVE · " + label + " " + p.latest.outcome + " · " + p.latest.utc.slice(11);
    } else if (demo.enabled && lastDemoEvent) {
      evSpan.setAttribute("class", "pipe-event is-demo");
      const label = byId(lastDemoEvent.nodeId)?.short_label ?? lastDemoEvent.nodeId;
      evSpan.textContent = "DEMO · ripple · " + label;
    } else {
      evSpan.setAttribute("class", "pipe-event");
      evSpan.textContent = "LIVE · idle";
    }
    items.push(evSpan);
    $("ticker-expand").replaceChildren(...items);
  }

  function state(now, at) {
    const nodes = rowsVisible(), ids = new Set(nodes.map(n => n.id));
    const edges = scene.edges.filter(e => ids.has(e.source) && ids.has(e.target));
    const traces = [trace(pin, edges, true), trace(pin, edges, false)];
    const focusedShell = boundaryPreview?.id ?? shell;
    const visibleBoundaries = new Set(shellsVisible ? g.shells.keys() : [shell, boundaryPreview?.id].filter(Boolean));
    const highlight = new Set(shell ? g.shells.get(shell)?.members : []);
    for (const id of [...(spotlight ? spot(scene, now) : []), ...(activeGroup ?? [])]) highlight.add(id);
    const transient = events.filter(event => event.end > at && (event.publicActivity || current(byId(event.id), now)));
    return {
      scene, g, nodes, edges, selected:chosen, focusedShell, visibleBoundaries, labelsEnabled:labelsEnabled && !zen, focus, hover, highlight, now, tour, demo,
      spaceFx, intruders:drill.sample(at),
      moving:allowedMotion(), events:transient, beacons,
      traceNodes:new Set(traces.flatMap(t => t.ids)),
      traceLinks:new Set(traces.flatMap(t => [...t.links]))
    };
  }

  function schedule() {
    if (!lifetime.signal.aborted && !document.hidden && !frameId) frameId = requestAnimationFrame(render);
  }
  function invalidate() {
    dirty = true;
    schedule();
  }
  function stopFrames() {
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0; stats = null;
  }
  function clearIdle() { clearTimeout(idle); idle = 0; }
  function idleTimer(at) {
    clearIdle();
    if (!gpu || !tour.enabled || !allowedMotion() || hold || chosen || shell || tour.state !== "manual") return;
    idle = setTimeout(schedule, Math.max(0, C.limits.idle_resume_ms - (at - tour.start)));
  }
  function manual(at = performance.now()) {
    tour.yield(at); gpu?.cancel();
    $("tour-status").textContent = "";
    idleTimer(at); schedule();
  }
  function pauseEffects() {
    clearIdle(); stopFrames();
    gpu?.cancel(); gpu?.stopDamping();
    tour.tick(performance.now(), false, []);
    demo.hold(true); defenseUI();
    events = []; beacons.clear(); hold = false;
    $("tour-status").textContent = "";
  }
  function perf(at, activeAnim) {
    if (!activeAnim) { stats = null; return; }
    if (!stats) { stats = {start:at + 600, frames:0}; return; }
    if (at < stats.start) return;
    stats.frames++;
    const duration = at - stats.start;
    if (duration < C.limits.frame_window_ms) return;
    const fps = stats.frames * 1000 / duration;
    stats = null;
    if (fps >= C.limits.active_fps_floor) return;
    if (gpu.bloom) gpu.direct();
    else fallback("3D is below 20 FPS · Plain");
  }

  function hasLiveFx(model, now, at) {
    return model.events.length > 0 ||
      model.nodes.some(n => current(n, now) && (active(n) || at - (beacons.get(n.id) ?? -Infinity) < 2000)) ||
      model.edges.some(e => eligibleEdge(e, now));
  }

  function render(at) {
    frameId = 0;
    if (!scene || document.hidden) return;
    totalFrames++;
    const now = liveTime();
    demo.hold(!allowedMotion());
    const visNodes = rowsVisible();
    if (allowedMotion()) demo.tick(at, scene, visNodes.map(n => n.id));
    const completed = drill.tick(at, spaceFx && allowedMotion(), demo.enabled, scene, g);
    defenseUI();
    if (completed && !$("console").hidden) colorConsole();
    const model = state(now, at), reserved = reservedRects();
    const defenseLayer = $("defense-fx");
    setHidden(defenseLayer, Boolean(gpu) || !drill.wave);
    minimap.rebuild(scene, g, model.nodes, gpu ? "3d" : "plain", flat.fitBox);

    if (!gpu) {
      if (dirty) { flat.draw(model, at, reserved); dirty = false; }
      else flat.animate(model, at, reserved);
      if (!defenseLayer.hidden) {
        const rect = diagram.getBoundingClientRect();
        defenseLayer.setAttribute("viewBox", "0 0 " + rect.width + " " + rect.height);
        Drawing.drawPlainDefense(defenseLayer, point => flat.screen(point), model.intruders);
      } else if (defenseLayer.children.length) defenseLayer.replaceChildren();
      minimap.updatePlain(flat.viewBox, g, model.events, demo.ripples(at), at);
      updateTicker(now);
      if (scene.nodes.length && want3D && !failed) {
        frameId = requestAnimationFrame(() => { frameId = 0; enable3D(); }); return;
      }
      if (model.moving && (demo.enabled || drill.wave || hasLiveFx(model, now, at))) schedule();
      return;
    }

    const lockedSelection = Boolean(chosen || shell);
    const previous = tour.state, previousTarget = tour.target;
    const ids = candidates(scene, model.nodes, now);
    if (!gpu.framing && !lockedSelection) tour.tick(at, model.moving && !hold, ids);
    if (hold || lockedSelection) tour.yield(at);
    if (tour.state === "fly" && previous !== "fly") {
      $("tour-status").textContent = "Visiting " + byId(tour.target).label;
    } else if (tour.state === "orbit" && previous === "fly" && byId(previousTarget)) {
      $("tour-status").textContent = "Visited " + byId(previousTarget).label;
    } else if (tour.state === "orbit" && previous === "manual") {
      $("tour-status").textContent = "Orbiting " + byId(scene.root_id).label;
    }

    try { projected = gpu.draw(model, at, reserved); dirty = false; }
    catch { fallback("3D rendering unavailable · Plain"); return; }

    minimap.update3D(gpu.cameraInfo(), g, model.events, demo.ripples(at), at);
    updateTicker(now);
    perf(at, model.moving);
    if (model.moving) schedule();
  }

  function fallback(message) {
    pauseEffects();
    gpu?.dispose(); gpu = null; projected.clear();
    view = "plain"; failed = true; rendererUI();
    if (message) setStatus(message);
    flat.resize(); invalidate();
  }
  function enable3D() {
    if (!scene?.nodes.length || !want3D || failed || gpu || lifetime.signal.aborted) return;
    try {
      const T = Drawing.resolveBundle(THREE_V5);
      assert(T);
      canvas.hidden = false;
      gpu = Drawing.three(T, canvas, overlay, () => schedule());
      view = "3d"; tour.start = -Infinity;
      demo.hold(!allowedMotion());
      rendererUI(); gpu.resize();
      gpu.frame(scene.nodes.map(n => n.id), g, true, performance.now(), false);
      if (chosen) focusSelectedNode(chosen, false);
      setStatus("3D · " + profileLabel(profile)); invalidate();
    } catch { fallback("3D unavailable · Plain"); }
  }
  function chooseMode(to3D, user = false) {
    if (to3D && (failed || !scene?.nodes.length)) return view;
    want3D = to3D;
    if (!to3D) {
      clearIdle(); stopFrames();
      gpu?.dispose(); gpu = null; projected.clear(); view = "plain";
      demo.hold(!allowedMotion());
      rendererUI(); flat.resize(); setStatus("Plain · " + profileLabel(profile));
    } else {
      if (scene) enable3D();
      rendererUI();
    }
    if (user) historyState(true);
    invalidate();
    return view;
  }
  function watchCanvas() {
    canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); fallback("WebGL context lost · Plain"); });
  }
  watchCanvas();
  function frame(ids, animate = true, full = false) {
    if (!g || !ids.length) return;
    const at = performance.now();
    manual(at); flat.frame(ids, g, full);
    if (gpu) { gpu.resize(); gpu.frame(ids, g, full, at, animate && allowedMotion()); }
    invalidate();
  }
  function focusSelectedNode(id, animate = true) {
    if (!g || !byId(id)) return;
    const at = performance.now();
    manual(at);
    flat.frame([id], g, false);
    if (gpu) {
      gpu.resize();
      const shift = Math.max(1, graph.clientWidth) > 850 ? C.fx.drawer_px : 0;
      gpu.focusNode(id, g, at, animate && allowedMotion(), shift);
    }
    invalidate();
  }

  function option(value, label) {
    const item = document.createElement("option"); item.value = value; item.textContent = label; return item;
  }
  const words = id => id.replaceAll("-", " ").replaceAll("_", " ");
  const profileLabel = () => "The Swarm";
  function controls() {
    for (const id of ["sector", "domain"]) {
      const element = $(id), old = element.value;
      const values = [...new Set(scene.nodes.map(n => n[id]))].sort(ascii);
      element.replaceChildren(option("", "All " + id + "s"), ...values.map(value => option(value, words(value))));
      element.value = values.includes(old) ? old : "";
    }
    const p = $("preset"), old = p.value;
    p.replaceChildren(...[...scene.presets].sort((a, b) => a.ordinal - b.ordinal).map(row => {
      const el = option(row.id, row.id === "full" ? "Full" : "The Swarm");
      el.disabled = row.disabled; return el;
    }));
    p.value = scene.presets.some(r => r.id === old && !r.disabled) ? old : "full";
    $("profile").value = profile;
  }
  function button(label, callback, cls = "") {
    const el = document.createElement("button");
    el.type = "button"; el.textContent = label;
    if (cls) el.setAttribute("class", cls);
    el.addEventListener("click", callback);
    return el;
  }
  function clearBoundaryPreview(surface) {
    if (boundaryPreview?.surface === surface) { boundaryPreview = null; invalidate(); }
  }
  function boundaryButton(row, caption, surface) {
    const el = button(caption, e => inspect(row.id, e.currentTarget), surface === "inspector" ? "inspect-boundary" : "");
    el.dataset.boundaryId = row.id;
    el.addEventListener("pointerenter", () => {
      boundaryPreview = {id:row.id, surface, el};
      invalidate();
    });
    const leave = () => { if (boundaryPreview?.el === el) clearBoundaryPreview(surface); };
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointercancel", leave);
    return el;
  }
  function list() {
    const container = $("entries"), activeElement = document.activeElement, oldButtons = nodeButtons;
    const visible = rowsVisible();
    nodeButtons = new Map(visible.map(n => {
      const el = oldButtons.get(n.id) ?? button(n.label, () => inspect(n.id, nodeButtons.get(n.id)));
      const live = current(n, liveTime());
      el.textContent = n.label + " · " + (live ? n.status : n.freshness === "current" ? "stale" : n.freshness);
      el.dataset.nodeId = n.id;
      el.setAttribute("aria-current", String(n.id === chosen));
      return [n.id, el];
    }));
    const oldBoundaries = boundaryButtons;
    boundaryButtons = new Map(scene.boundaries.map(b => {
      const caption = b.label + " · " + b.member_count + " members";
      const el = oldBoundaries.get(b.id) ?? boundaryButton(b, caption, "index");
      el.textContent = caption;
      el.setAttribute("aria-current", String(shell === b.id));
      return [b.id, el];
    }));
    container.replaceChildren(...nodeButtons.values(), ...boundaryButtons.values());
    const restore = !$("index").hidden ? (activeElement?.dataset?.nodeId ?? activeElement?.dataset?.boundaryId) : null;
    if (restore) (nodeButtons.get(restore) ?? boundaryButtons.get(restore))?.focus();
    $("count").textContent = visible.length + " / " + scene.node_count;
  }
  const formatPercent = value => Number.isFinite(value) && value >= 0 ?
    value.toFixed(1).replace(/\.0$/, "") + "%" : "—";
  function details(row) {
    const dl = document.createElement("dl");
    for (const [key, value] of Object.entries(row)) {
      const term = document.createElement("dt"), description = document.createElement("dd");
      term.textContent = words(key);
      description.textContent = key === "remaining_pct" ? formatPercent(value) : String(value);
      dl.append(term, description);
    }
    return dl;
  }
  function asOf(row) {
    if (!row) return null;
    const now = liveTime(), out = {...row};
    if (out.freshness === "current" && !current(out, now)) {
      out.freshness = "stale";
      if (Object.hasOwn(out, "pulse_intensity")) out.pulse_intensity = 0;
    }
    return out;
  }
  function chipEl(text, extra = "") {
    const s = document.createElement("span");
    s.setAttribute("class", "chip" + (extra ? " " + extra : ""));
    s.textContent = text;
    return s;
  }
  function inspector() {
    clearTimeout(ageTimer); ageTimer = 0;
    const row = chosen ? byId(chosen) : scene?.boundaries.find(b => b.id === shell);
    const boundary = chosen && row ? scene.boundaries.find(b => b.id === row.boundary_id) : null;
    if (inspectorBoundaryButton?.dataset.boundaryId !== boundary?.id) {
      clearBoundaryPreview("inspector");
      inspectorBoundaryButton = boundary ? boundaryButton(boundary, "Inspect boundary · " + boundary.label, "inspector") : null;
    }
    setHidden($("inspector"), !row || minimized.has("inspector") || Boolean(zen));
    hudUI();
    if (!row) {
      $("inspector-content").replaceChildren(); $("trace-status").textContent = "";
      return;
    }
    const content = $("inspector-content"), now = liveTime(), liveRow = asOf(row);
    const title = document.createElement("h2");
    title.setAttribute("class", "insp-title");
    title.textContent = row.label;
    const elems = [title];

    if (chosen) {
      const idRow = document.createElement("div");
      idRow.setAttribute("class", "chip-row");
      for (const val of [row.id, row.kind, row.ring, row.sector, row.domain, row.host, row.origin, row.architecture_state]) {
        if (val) idRow.append(chipEl(String(val)));
      }
      elems.push(idRow);
      if (inspectorBoundaryButton) elems.push(inspectorBoundaryButton);

      const health = liveRow.freshness === "current" ? liveRow.status : U;
      const statusMap = {
        ok:["● OK", "badge-ok"], warn:["▲ WARN", "badge-warn"],
        crit:["◆ CRIT", "badge-crit"], unknown:["○ UNKNOWN", "badge-unk"]
      };
      const [hText, hCls] = statusMap[health] ?? statusMap.unknown;
      const stRow = document.createElement("div");
      stRow.setAttribute("class", "chip-row");
      stRow.append(chipEl(hText, hCls), chipEl(liveRow.freshness.toUpperCase()));
      if (liveRow.observed_utc !== U) {
        const ageSec = Math.max(0, Math.round((now - Date.parse(liveRow.observed_utc)) / 1000));
        stRow.append(chipEl("AGE " + ageSec + "S"));
      }
      elems.push(stRow);

      const gGrid = document.createElement("div");
      gGrid.setAttribute("class", "gauge-grid");
      const loadCard = document.createElement("div");
      loadCard.setAttribute("class", "gauge-card");
      const loadLbl = document.createElement("div"); loadLbl.setAttribute("class", "gauge-label"); loadLbl.textContent = "Load";
      const loadVal = document.createElement("div"); loadVal.setAttribute("class", "gauge-val"); loadVal.textContent = liveRow.load;
      const segs = document.createElement("div"); segs.setAttribute("class", "seg-row");
      const lvl = {low:1, mid:2, high:3}[liveRow.load] ?? 0;
      for (let i = 1; i <= 3; i++) {
        const seg = document.createElement("span");
        seg.setAttribute("class", i <= lvl ? "seg on" : "seg");
        segs.append(seg);
      }
      loadCard.append(loadLbl, loadVal, segs);

      const pulseCard = document.createElement("div");
      pulseCard.setAttribute("class", "gauge-card");
      const pLbl = document.createElement("div"); pLbl.setAttribute("class", "gauge-label"); pLbl.textContent = "Pulse";
      const pVal = document.createElement("div"); pVal.setAttribute("class", "gauge-val");
      pVal.textContent = String(liveRow.pulse_intensity) + " / 100";
      const pTrack = document.createElement("div"); pTrack.setAttribute("class", "bar-track");
      const pFill = document.createElement("div"); pFill.setAttribute("class", "bar-fill");
      pFill.style.width = liveRow.pulse_intensity + "%";
      pTrack.append(pFill); pulseCard.append(pLbl, pVal, pTrack);
      gGrid.append(loadCard, pulseCard);

      for (const [k, label] of [["active_count", "Active Workers"], ["depth", "Queue Depth"], ["arrival_count", "Arrivals"]]) {
        const card = document.createElement("div"); card.setAttribute("class", "gauge-card");
        const l = document.createElement("div"); l.setAttribute("class", "gauge-label"); l.textContent = label;
        const v = document.createElement("div"); v.setAttribute("class", "gauge-val");
        v.textContent = liveRow[k] < 0 ? "— no data" : String(liveRow[k]);
        card.append(l, v); gGrid.append(card);
      }
      elems.push(gGrid);

      const actSec = document.createElement("div");
      actSec.setAttribute("class", "insp-sec");
      const actH = document.createElement("h3"); actH.textContent = "Live Sector & Telemetry";
      actSec.append(actH);
      const secPeers = scene.nodes.filter(n => n.sector === row.sector);
      const secActive = secPeers.filter(n => current(n, now) && active(n)).length;
      const secLine = document.createElement("div");
      secLine.setAttribute("class", "insp-list");
      secLine.textContent = "Sector " + row.sector + ": " + secActive + " active of " + secPeers.length;
      actSec.append(secLine);

      for (const w of scene.workers.filter(w => w.lane_id === row.id)) {
        const line = document.createElement("div"); line.setAttribute("class", "insp-list");
        line.textContent = "Worker " + w.host + ": " + w.active_count + " active (" + asOf(w).freshness + ")";
        actSec.append(line);
      }
      for (const q of scene.queue.filter(q => q.node_id === row.id)) {
        const line = document.createElement("div"); line.setAttribute("class", "insp-list");
        line.textContent = "Queue depth: " + q.depth + " (" + asOf(q).freshness + ")";
        actSec.append(line);
      }
      for (const al of scene.alerts.filter(a => a.node_id === row.id && current(a, now))) {
        const line = document.createElement("div"); line.setAttribute("class", "insp-list");
        line.textContent = "Alert: " + al.reason + " [" + al.severity + "]";
        actSec.append(line);
      }
      for (const sl of scene.session_log.filter(s => s.node_id === row.id).slice(-5)) {
        const line = document.createElement("div"); line.setAttribute("class", "insp-list");
        line.textContent = sl.observed_utc.slice(11) + " · " + sl.outcome;
        actSec.append(line);
      }
      elems.push(actSec);

      const visibleSet = new Set(rowsVisible().map(n => n.id));
      for (const [dirLabel, isIn] of [["Inbound", true], ["Outbound", false]]) {
        const relEdges = scene.edges.filter(e => (isIn ? e.target : e.source) === row.id);
        const nSec = document.createElement("div"); nSec.setAttribute("class", "insp-sec");
        const nH = document.createElement("h3"); nH.textContent = dirLabel + " (" + relEdges.length + ")";
        nSec.append(nH);
        for (const e of relEdges) {
          const peerId = isIn ? e.source : e.target, peer = byId(peerId);
          const btn = button((peer?.label ?? peerId) + " · " + e.kind + " · " + asOf(e).evidence,
            ev => inspect(peerId, ev.currentTarget), "neighbor-btn");
          btn.disabled = !visibleSet.has(peerId);
          nSec.append(btn);
        }
        elems.push(nSec);
      }

      const rawDetails = document.createElement("details");
      const rawSum = document.createElement("summary");
      rawSum.textContent = "All fields";
      rawDetails.append(rawSum, details(liveRow));
      elems.push(rawDetails);

      if (demo.enabled) {
        const note = document.createElement("div");
        note.setAttribute("class", "demo-note");
        note.textContent = "Motion may be simulated. Source: " + hooks.sourceText() + ".";
        elems.push(note);
      }
      if (!document.hidden) ageTimer = setTimeout(inspector, 5000);
    } else if (shell) {
      elems.push(details(liveRow));
      const visible = new Set(rowsVisible().map(n => n.id));
      for (const id of g.shells.get(shell).members) {
        const n = byId(id);
        const member = button(n.label, e => inspect(id, e.currentTarget), "neighbor-btn");
        member.disabled = !visible.has(id);
        elems.push(member);
      }
    }

    content.replaceChildren(...elems);
    $("pin").hidden = !chosen;
    $("focus-sector").hidden = !chosen;
    $("pin").textContent = pin === chosen ? "Clear trace" : "Pin directed trace";
    if (pin) {
      const incoming = trace(pin, scene.edges, true), outgoing = trace(pin, scene.edges, false);
      $("trace-status").textContent = incoming.ids.length + " incoming · " + outgoing.ids.length + " outgoing";
    } else $("trace-status").textContent = "";
  }

  function inspect(id, source, animate = true, save = true) {
    if (!scene) return false;
    const n = byId(id), b = scene.boundaries.find(x => x.id === id);
    if (!n && !b) return false;
    minimized.delete("inspector");
    const previous = chosen ?? shell;
    chosen = n ? id : null; shell = b ? id : null; opener = source ?? null; activeGroup = null;
    if (n) focus = id;
    clearIdle();
    inspector(); list(); if (save) historyState();
    if (animate) {
      if (n) focusSelectedNode(id, true);
      else frame(g.shells.get(id).members, true);
    }
    if (source && !zen) $("inspector-close").focus();
    invalidate();
    if (previous !== id) hooks.select(id);
    return true;
  }

  function closeInspector(restore = true) {
    clearTimeout(ageTimer); ageTimer = 0;
    minimized.delete("inspector");
    const previous = chosen ?? shell;
    chosen = shell = null; inspector(); list(); historyState();
    const nowAt = performance.now();
    tour.yield(nowAt); idleTimer(nowAt);
    if (restore) {
      const id = opener?.dataset?.nodeId;
      const boundary = opener?.dataset?.boundaryId;
      const replacement = boundaryButtons.get(boundary);
      const inIndex = Boolean(id || replacement === opener);
      const targetEl = (opener?.isConnected && (!inIndex || !$("index").hidden)) ? opener :
        (!$("index").hidden ? (nodeButtons.get(id) ?? replacement) : null) ?? graph;
      targetEl.focus();
    }
    opener = null; invalidate();
    if (previous) hooks.select(null);
  }

  function makeEl(tag, cls = "", text = "") {
    const el = document.createElement(tag);
    if (cls) el.setAttribute("class", cls);
    if (text !== "") el.textContent = text;
    return el;
  }
  function consoleCard(number, title, badge = "") {
    const card = makeEl("section", "cmd-card hud-frame");
    const head = makeEl("h3", "cmd-card-head");
    head.append(makeEl("span", "", String(number).padStart(2, "0") + " // " + title));
    if (badge) head.append(makeEl("span", "cmd-card-badge", badge));
    card.append(head);
    return card;
  }
  function renderConsoleDetail(title, dataObj, jumpNodeId = null) {
    const box = $("console-detail");
    const head = makeEl("div", "cmd-detail-head", title);
    const cleaned = Object.fromEntries(Object.entries(dataObj).map(([k, v]) => [k, v === -1 ? "—" : v]));
    const nodes = [head];
    if (jumpNodeId && byId(jumpNodeId)) {
      const actions = makeEl("div", "inspector-actions");
      actions.append(button("Fly To Node in 3D", e => inspect(jumpNodeId, e.currentTarget)));
      nodes.push(actions);
    }
    nodes.push(details(cleaned));
    box.replaceChildren(...nodes);
  }
  const telemetry = new TopologyTelemetry(() => profile, () => {
    if (!$("console").hidden) colorConsole();
  }, pushActivity);
  function pushActivity(ev) {
    if (!scene || !ev || typeof ev.id !== "string" || !byId(ev.id)) return false;
    const at = performance.now(), strength = finiteRange(ev.strength, 100) ? clampVal(ev.strength, 20, 100) : 90;
    events = [...events, {id:ev.id, start:at, end:at + 1800, strength, publicActivity:true}].slice(-C.fx.ripple_cap);
    invalidate();
    return true;
  }
  function quotaCard(title, pools) {
    const card = consoleCard(1, title);
    const reports = telemetry.get("quotas");
    const keys = Object.keys(pools);
    const staged = !reports;
    for (const [i, key] of keys.entries()) {
      const reading = reports?.[key];
      const remaining = reading?.remaining ?? (staged ? [74,58,86,65,91,69][i] : null);
      const label = pools[key] ?? words(key);
      const line = makeEl("span", "telemetry-row");
      const meter = makeEl("meter", "telemetry-meter");
      meter.setAttribute("aria-label", label + " remaining");
      meter.setAttribute("max", "100");
      if (remaining !== null && remaining >= 0) {
        meter.setAttribute("value", String(remaining));
        if (remaining <= 15) meter.setAttribute("class", "telemetry-meter is-crit");
        else if (remaining <= 35) meter.setAttribute("class", "telemetry-meter is-warn");
      } else {
        setHidden(meter, true);
      }
      line.append(makeEl("span", "", label), meter, makeEl("span", "telemetry-value", formatPercent(remaining)));
      card.append(line);
    }
    return card;
  }

  function telemetryCards() {
    const swarm = telemetry.get("swarm");
    const titles = [
      "Swarm Pool & Channel Capacity", "Active Swarm Workers / Skills / Plugins Slot Matrix",
      "Swarm Gateway & Allowlist Defense Intercept Log", "Relay & Message Bus Throughput",
      "Swarm Health & Consensus SLO Strip"
    ];
    const quota = quotaCard(titles[0], SWARM_POOLS);
    const [workers, defense, bus, slo] = titles.slice(1).map((title, i) => consoleCard(i + 2, title));
    const workerRows = telemetry.get("workers");
    for (const [i, [key,label]] of Object.entries(SWARM_SLOTS).entries()) {
      const row = workerRows ? workerRows[key] : {active:[2,1,1,3][i], capacity:[6,4,4,8][i]};
      const line = makeEl("div", "telemetry-row");
      const cells = makeEl("span", "slot-cells");
      cells.setAttribute("aria-hidden", "true");
      const count = Math.min(12, row?.capacity ?? row?.active ?? 0);
      const used = row?.capacity ? Math.round(count * row.active / row.capacity) : count;
      for (let n = 0; n < count; n++) cells.append(makeEl("span", n < used ? "slot-used" : ""));
      let value = row ? row.active + " active" : "—";
      if (row?.capacity) value = row.active + " / " + row.capacity + " · " + formatPercent(100 * row.active / row.capacity);
      line.append(makeEl("span", "", label), cells, makeEl("span", "telemetry-value", value));
      workers.append(line);
    }
    const intercepts = [
      ...(telemetry.get("defense") ?? []).map(row => ({...row, source:"LIVE API"})),
      ...drill.history.filter(row => row.profile === profile).map(row => ({...row, source:"DEMO · SIMULATED"}))
    ].sort((a,b) => ascii(b.timestamp,a.timestamp));
    const log = makeEl("div", "defense-log");
    if (!intercepts.length) log.append(makeEl("p", "cmd-empty", "No intercepts recorded"));
    for (const row of intercepts.slice(0, 24)) {
      const time = makeEl("time", "", row.timestamp.slice(0, 19).replace("T", " ") + " UTC");
      time.setAttribute("datetime", row.timestamp);
      const entry = makeEl("div", "defense-log-row");
      entry.append(makeEl("span", "cmd-kpi is-violet", row.source), time,
        makeEl("span", "", row.count + " neutralized · " + row.vector + " · " + row.shield));
      log.append(entry);
    }
    defense.append(log);
    const liveBus = swarm?.samples?.length ? swarm.samples : null;
    const points = liveBus ?? [9,13,11,19,16,24,21,19,30,23,32,26,28,23,31,35];
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 320 68");
    svg.setAttribute("class", "telemetry-spark");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", titles[3] + " history");
    const path = document.createElementNS(svg.namespaceURI ?? "http://www.w3.org/2000/svg", "polyline");
    const max = Math.max(1, ...points);
    const series = points.length === 1 ? [points[0], points[0]] : points;
    path.setAttribute("points", series.map((n,i) => (4 + i * 312 / (series.length - 1)) + "," + (64 - 58 * n / max)).join(" "));
    svg.append(path);
    bus.append(svg, makeEl("span", "cmd-meta", points.at(-1) + " messages/min · " + (liveBus ? hooks.sourceText() : "STAGED DEMO")));
    const sloRows = telemetry.get("slo");
    const health = makeEl("div", "telemetry-health");
    for (const [i,[key,label]] of Object.entries(SWARM_SLO).entries()) {
      const status = sloRows ? sloRows[key] ?? "unknown" : ["ok","ok","warn","fresh"][i];
      const tone = /^(ok|green|pass|healthy|fresh|ready)$/.test(status) ? " is-ok" :
        /^(red|fail|failed|blocked|crit)$/.test(status) ? " is-critical" : " is-warn";
      health.append(makeEl("span", "cmd-kpi" + tone, label + " · " + status.toUpperCase()));
    }
    slo.append(health);
    return [quota, workers, defense, bus, slo];
  }

  function colorConsole() {
    if (!scene) return;
    const nowMs = liveTime();
    const sources = telemetry.status();
    $("feed-sources").replaceChildren(...FEED_KEYS.map(key => {
      const live = sources[key] === "live";
      const source = live ? hooks.sourceText() : "STAGED DEMO";
      const pill = makeEl("span", "cmd-kpi" + (live ? " is-ok" : ""),
        key[0].toUpperCase() + key.slice(1) + " · " + source);
      pill.dataset.subsystem = key;
      return pill;
    }));
    const visible = rowsVisible();
    const liveCount = scene.nodes.filter(n => current(n, nowMs) && n.status !== U).length;
    const alertCount = scene.alerts.length;

    const kpiBox = $("console-kpis");
    if (kpiBox) {
      kpiBox.replaceChildren(
        makeEl("span", "cmd-kpi is-violet", "PROFILE " + profileLabel(profile).toUpperCase()),
        makeEl("span", "cmd-kpi", "NODES " + visible.length + "/" + scene.nodes.length),
        makeEl("span", "cmd-kpi", "EDGES " + scene.edges.length),
        makeEl("span", "cmd-kpi" + (alertCount ? " is-warn" : ""), "ALERTS " + alertCount),
        makeEl("span", "cmd-kpi", "LIVE NODES " + liveCount)
      );
    }

    $("console-tabs").replaceChildren();
    $("console-content").replaceChildren(...telemetryCards());
    const selected = byId(chosen) ?? byId(scene.root_id);
    if (selected) renderConsoleDetail(selected.label + " · SUMMARY", asOf(selected), selected.id);
    const latest = hooks.latest();
    if (latest) $("console-detail").append(makeEl("p", "cmd-meta", latest.summary));
  }
  function consoleUI() {
    const open = !$("console").hidden;
    for (const el of consoleTriggers) {
      el.setAttribute("aria-expanded", String(open));
      if (el !== $("ticker-expand")) el.textContent = open ? "Command Center ▼" : "Command Center ▲";
    }
  }
  function toggleConsole() {
    if (zen) return;
    const el = $("console"), open = el.hidden;
    if (open) minimized.delete("console"); else minimized.add("console");
    setHidden(el, !open);
    el.inert = !open;
    hudUI();
    if (open && scene) colorConsole();
    $(open ? "console-close" : "console-restore").focus();
    invalidate();
  }
  function toggleIndex() {
    if (zen) return;
    const el = $("index"), open = el.hidden;
    if (open) minimized.delete("index"); else minimized.add("index");
    setHidden(el, !open);
    hudUI();
    if (open) { list(); $("index-close").focus(); }
    else { clearBoundaryPreview("index"); $("index-restore").focus(); }
    invalidate();
  }
  function filterChanged() {
    if (!scene) return;
    list();
    const rows = rowsVisible();
    if (rows.length) frame(rows.map(n => n.id), true, false);
    else invalidate();
  }
  function resetView() {
    if (!scene) return;
    $("search").value = $("sector").value = $("domain").value = "";
    $("preset").value = "full"; pin = focus = null; activeGroup = null;
    spotlight = false; $("spotlight").setAttribute("aria-pressed", "false");
    closeInspector(false); list(); traceCursor = {in:0, out:0};
    frame(scene.nodes.map(n => n.id), false, true); graph.focus();
  }
  function toggleSpotlight() {
    if (!scene) return;
    spotlight = !spotlight; $("spotlight").setAttribute("aria-pressed", String(spotlight));
    const ids = new Set(rowsVisible().map(n => n.id));
    if (spotlight) frame(spot(scene, liveTime()).filter(id => ids.has(id)), true);
    invalidate();
  }
  function triggerBurst() {
    if (!scene || !demo.enabled) return;
    const at = performance.now();
    demo.burst(at, scene, rowsVisible().map(n => n.id));
    invalidate();
  }
  function toggleDemo() {
    demo.set(!demo.enabled);
    if (!demo.enabled) {
      demoCounts = {INGEST:0, ROUTE:0, RUN:0, VERIFY:0, SHIP:0};
      lastDemoEvent = null;
    }
    demoUI();
    if (chosen) inspector();
    if (scene) updateTicker(liveTime());
    invalidate();
  }

  function scheduleExpiry() {
    clearTimeout(deadline);
    if (!scene) return;
    const now = liveTime(), deadlines = [...scene.nodes, ...scene.edges, ...C.diagnostics.flatMap(k => scene[k])]
      .map(r => Date.parse(r.stale_after_utc)).filter(end => end > now);
    if (deadlines.length) deadline = setTimeout(expire, Math.max(1, Math.min(...deadlines) - now));
  }
  function expire() {
    if (!scene) return;
    const now = liveTime();
    for (const [id, row] of arrivals.baseline) if (!current(row, now)) arrivals.baseline.delete(id);
    list(); inspector(); if (!$("console").hidden) colorConsole();
    updateTicker(now); scheduleExpiry(); invalidate();
  }

  function install(data) {
    const previous = chosen ?? shell;
    const changed = !scene || !same(scene.nodes.map(n => [n.id, n.ring, n.angle_deg, n.elevation_units]),
                                   data.nodes.map(n => [n.id, n.ring, n.angle_deg, n.elevation_units]));
    const priorNow = scene ? liveTime() : 0;
    const at = performance.now();
    scene = data;
    seenUTC = clock(data.observed_utc); seenMono = at; seenWall = Date.now();
    maxElapsed = Math.max(0, priorNow - seenUTC);
    const now = liveTime();
    const surges = arrivals.sample(data, now, at);
    events = events.filter(x => !changed && x.end > at && byId(x.id) &&
      (x.publicActivity || current(byId(x.id), now)));
    if (changed) {
      g = geometry(data);
      if (!byId(chosen)) chosen = focus = hover = pin = null;
      if (!data.boundaries.some(b => b.id === shell)) shell = boundaryPreview = null;
      urgentSeen.clear(); beacons.clear(); drill.clear();
      demoCounts = {INGEST:0, ROUTE:0, RUN:0, VERIFY:0, SHIP:0}; lastDemoEvent = null;
    }
    const animate = allowedMotion() && (!failed || !want3D);
    if (animate) events = [...events, ...surges.filter(x => flashes.claim(x.start))].slice(-C.fx.ripple_cap);
    for (const n of data.nodes) {
      if (!current(n, now) || !["warn", "crit"].includes(n.status)) { urgentSeen.delete(n.id); continue; }
      if (urgentSeen.get(n.id) !== n.status && animate && flashes.claim(at, true)) beacons.set(n.id, at);
      urgentSeen.set(n.id, n.status);
    }
    controls();
    if (changed && data.nodes.length) {
      flat.frame(data.nodes.map(n => n.id), g, true);
      if (gpu) frame(data.nodes.map(n => n.id), false, true);
    }
    if (!data.nodes.length && gpu) chooseMode(false);
    list(); inspector(); updateTicker(now);
    if (!$("console").hidden) colorConsole();
    setStatus(profileLabel(profile) + (data.coverage === "available" ? " · Live" : " · Trace " + data.coverage));
    rendererUI(); scheduleExpiry(); invalidate();
    if (previous && previous !== (chosen ?? shell)) hooks.select(chosen ?? shell);
  }

  function picking(e) {
    if (!scene || !g) return null;
    if (!gpu) {
      const hitEl = e.target.closest?.(".graph-hit")?.dataset?.id;
      if (hitEl) return hitEl;
      const rect = diagram.getBoundingClientRect();
      const lx = e.clientX - rect.left, ly = e.clientY - rect.top;
      let best = null, bestDist = C.fx.fallback_px;
      for (const n of rowsVisible()) {
        const [sx, sy] = flat.screen(g.points.get(n.id));
        const d = Math.hypot(lx - sx, ly - sy);
        if (d <= bestDist) { bestDist = d; best = n.id; }
      }
      return best ?? (labelsEnabled ? overlay.pickChip(lx, ly) : null);
    }
    const rect = canvas.getBoundingClientRect();
    const lx = e.clientX - rect.left, ly = e.clientY - rect.top;
    const rayHit = gpu.pick(lx, ly);
    if (rayHit) return rayHit;
    let best = null, score = Infinity;
    for (const [n, [x, y, z]] of projected) {
      const distance = Math.hypot(lx - x, ly - y);
      if (distance <= C.fx.fallback_px && distance + z < score) {
        score = distance + z; best = n.id;
      }
    }
    return best ?? (labelsEnabled ? overlay.pickChip(lx, ly) : null);
  }

  graph.addEventListener("contextmenu", e => e.preventDefault());
  graph.addEventListener("pointerleave", () => {
    graph.dataset.hover = "0";
    if (hover) { hover = null; invalidate(); }
  });
  graph.addEventListener("pointerdown", e => {
    hold = true; manual();
    press = {
      x0:e.clientX, y0:e.clientY, x:e.clientX, y:e.clientY,
      id:picking(e), drag:false, button:e.button,
      pointerType:e.pointerType || "mouse"
    };
  }, true);
  graph.addEventListener("pointermove", e => {
    if (!press) {
      const hit = picking(e);
      graph.dataset.hover = hit ? "1" : "0";
      if (hit !== hover) { hover = hit; invalidate(); }
      return;
    }
    const total = Math.hypot(e.clientX - press.x0, e.clientY - press.y0);
    const limit = press.pointerType === "touch" ? C.fx.drag_px_touch : C.fx.drag_px;
    if (total > limit) press.drag = true;
    if (press.drag) {
      graph.dataset.drag = "1";
      const dx = e.clientX - press.x, dy = e.clientY - press.y;
      if (!gpu) flat.pan(dx, dy);
      press.x = e.clientX; press.y = e.clientY;
      invalidate();
    }
  });
  function pointerEnd(e) {
    if (!press) return;
    hold = false;
    graph.dataset.drag = "0";
    const wasTap = e.type === "pointerup" && !press.drag && press.button === 0;
    const tapId = wasTap ? (press.id ?? picking(e)) : null;
    press = null;
    tour.yield(performance.now()); idleTimer(performance.now());
    if (tapId) inspect(tapId, graph);
    else if (wasTap && (chosen || shell) && (e.target === canvas || e.target === diagram || e.target === graph)) {
      closeInspector(false);
    }
    invalidate();
  }
  listen(window, "pointerup", pointerEnd);
  listen(window, "pointercancel", pointerEnd);
  graph.addEventListener("wheel", e => {
    manual();
    if (!gpu) {
      e.preventDefault();
      flat.zoom(Math.exp(Math.max(-0.5, Math.min(0.5, e.deltaY * 0.0015))), e.clientX, e.clientY);
      invalidate();
    } else schedule();
  }, {capture:true, passive:false});

  minimapEl.addEventListener("click", e => {
    if (!scene || !g) return;
    const rect = minimapEl.getBoundingClientRect();
    const hit = minimap.pick(e.clientX - rect.left, e.clientY - rect.top, gpu ? "3d" : "plain");
    if (hit.kind === "sector") {
      const members = rowsVisible().filter(n => n.sector === hit.sector).map(n => n.id);
      if (members.length) frame(members, true, false);
    } else if (hit.kind === "core") {
      const vis = rowsVisible().map(n => n.id);
      if (vis.length) frame(vis, true, true);
    } else if (hit.kind === "xz" && gpu) {
      manual(); gpu.panXZ(hit.x, hit.z, performance.now(), allowedMotion()); invalidate();
    } else if (hit.kind === "xy") {
      manual(); flat.centerAt(hit.x, hit.y); invalidate();
    }
  });
  minimapEl.addEventListener("dblclick", e => {
    e.preventDefault();
    if (!scene) return;
    const vis = rowsVisible().map(n => n.id);
    if (vis.length) frame(vis, true, true);
  });

  function focusNode(id) {
    if (!nodeButtons.has(id)) return;
    focus = id;
    if (!$("index").hidden) nodeButtons.get(id).focus();
    else graph.focus();
    invalidate();
  }
  function arrow(key) {
    const nodes = rowsVisible(), n = byId(focus);
    if (!nodes.length) return;
    if (!n || !nodes.includes(n)) { focusNode(nodes[0].id); return; }
    if (key === "ArrowLeft" || key === "ArrowRight") {
      const ring = nodes.filter(x => x.ring === n.ring);
      const delta = key === "ArrowLeft" ? ring.length - 1 : 1;
      focusNode(ring[(ring.indexOf(n) + delta) % ring.length].id);
    } else {
      const direction = key === "ArrowUp" ? -1 : 1;
      let rank = C.ringOrder[n.ring] + direction;
      while (rank >= 0 && rank < scene.rings.length) {
        const pool = nodes.filter(x => C.ringOrder[x.ring] === rank);
        if (pool.length) {
          pool.sort((a, b) => angular(n.angle_deg, a.angle_deg) - angular(n.angle_deg, b.angle_deg) || order(a, b));
          focusNode(pool[0].id); break;
        }
        rank += direction;
      }
    }
  }
  function traverse(incoming) {
    if (!scene) return;
    const ids = new Set(rowsVisible().map(n => n.id));
    const path = trace(pin ?? chosen ?? focus, scene.edges, incoming).ids.filter(id => ids.has(id));
    const dir = incoming ? "in" : "out";
    if (path.length) focusNode(path[traceCursor[dir]++ % path.length]);
  }
  listen(document, "keydown", e => {
    if (!scene && !["l","z"].includes(e.key.toLowerCase())) return;
    if (e.key === "Escape") {
      if ($("search").value || document.activeElement === $("search")) {
        $("search").value = ""; graph.focus(); filterChanged();
      } else if (chosen || shell) closeInspector();
      else if (pin) { pin = null; inspector(); invalidate(); }
      else if (spotlight) toggleSpotlight();
      else if (!$("console").hidden) toggleConsole();
      else if (!$("index").hidden) toggleIndex();
      else if ($("more").open) $("more").open = false;
      else return;
      e.preventDefault(); return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest("input,textarea,select,[contenteditable]")) return;
    const key = e.key.toLowerCase();
    if (["l","z"].includes(key) && e.repeat) return;
    if (e.key.startsWith("Arrow") && (e.target === graph || !!e.target.dataset.nodeId)) {
      e.preventDefault(); manual(); arrow(e.key);
    } else if (["-", "=", "+"].includes(key)) {
      e.preventDefault(); manual();
      if (gpu) gpu.navigate(key === "-" ? "-" : "+"); else flat.zoom(key === "-" ? 1.18 : 0.85);
      invalidate();
    } else if (key === "enter" && e.target === graph && focus) {
      e.preventDefault(); inspect(focus, graph);
    } else if (/^[1-6]$/.test(key)) {
      const choice = scene.presets.find(p => p.ordinal === Number(key));
      if (choice && !choice.disabled) { e.preventDefault(); $("preset").value = choice.id; filterChanged(); }
    } else {
      const commands = {
        r:resetView, "/":() => $("search").focus(), t:toggleConsole, i:toggleIndex, m:toggleMotion, l:toggleLabels, z:toggleZen,
        "[":() => { manual(); traverse(true); }, "]":() => { manual(); traverse(false); }
      };
      if (Object.hasOwn(commands, key)) { e.preventDefault(); commands[key](); }
    }
  });
  function toggleLabels() {
    labelsEnabled = !labelsEnabled;
    rendererUI(); invalidate();
  }
  function toggleMotion() {
    paused = !paused;
    demo.hold(!allowedMotion());
    if (!allowedMotion()) pauseEffects(); else manual();
    rendererUI(); invalidate();
  }
  $("entries").addEventListener("focusin", e => {
    if (e.target.dataset.nodeId) { focus = e.target.dataset.nodeId; invalidate(); }
  });
  $("profile").addEventListener("change", () => { $("profile").value = profile; });
  $("refresh").addEventListener("click", hooks.refresh);
  $("live").addEventListener("change", event => hooks.live(event.target.checked));
  $("search").addEventListener("input", filterChanged);
  for (const id of ["sector", "domain", "preset"]) $(id).addEventListener("change", filterChanged);
  $("mode").addEventListener("click", () => chooseMode(view === "plain", true));
  $("reset-view").addEventListener("click", resetView);
  $("motion").addEventListener("click", toggleMotion);
  $("labels-toggle").addEventListener("click", toggleLabels);
  $("boundaries-toggle").addEventListener("click", () => {
    shellsVisible = !shellsVisible;
    rendererUI(); invalidate();
  });
  $("spotlight").addEventListener("click", toggleSpotlight);
  $("demo-toggle").addEventListener("click", toggleDemo);
  $("burst").addEventListener("click", triggerBurst);
  $("index-toggle").addEventListener("click", toggleIndex);
  $("index-close").addEventListener("click", toggleIndex);
  $("index-restore").addEventListener("click", toggleIndex);
  $("inspector-close").addEventListener("click", () => {
    minimized.add("inspector");
    clearBoundaryPreview("inspector"); inspector(); $("inspector-restore").focus(); invalidate();
  });
  $("inspector-restore").addEventListener("click", () => {
    minimized.delete("inspector"); inspector(); $("inspector-close").focus(); invalidate();
  });
  for (const [id, panel] of panelMinimizers) {
    $(id + "-min").addEventListener("click", () => minimizePanel(id, panel, true));
    $(id + "-restore").addEventListener("click", () => minimizePanel(id, panel, false));
  }
  $("zen-toggle").addEventListener("click", toggleZen);
  $("zen-restore").addEventListener("click", toggleZen);
  $("space-fx-toggle").addEventListener("click", toggleSpace);
  $("attack-btn").addEventListener("click", () => triggerAttack("single"));
  $("raid-btn").addEventListener("click", () => triggerAttack("raid"));
  const consoleExpand = $("console-expand");
  consoleExpand.addEventListener("click", () => {
    const c = $("console"), next = c.dataset.expanded !== "1";
    const label = next ? "Restore Command Center to dock" : "Maximize Command Center";
    c.dataset.expanded = next ? "1" : "0";
    consoleExpand.setAttribute("aria-pressed", String(next));
    consoleExpand.setAttribute("aria-label", label);
    consoleExpand.title = label;
    consoleExpand.textContent = next ? "Restore ⤡" : "Maximize ⤢";
    invalidate();
  });
  for (const el of [...consoleTriggers, $("console-close"), $("console-restore")]) {
    el.addEventListener("click", toggleConsole);
  }
  const consolePanel = $("console");
  consolePanel.addEventListener("transitionend", e => { if (e.target === consolePanel) invalidate(); });
  $("pin").addEventListener("click", () => {
    pin = pin === chosen ? null : chosen; traceCursor = {in:0, out:0}; inspector(); invalidate();
  });
  $("focus-sector").addEventListener("click", () => {
    const row = chosen ? byId(chosen) : null;
    if (!row) return;
    $("sector").value = row.sector; filterChanged();
  });
  $("inspector-reset").addEventListener("click", resetView);
  $("autopilot").addEventListener("click", () => {
    tour.enabled = !tour.enabled; manual(); rendererUI();
  });
  listen(reduced, "change", () => {
    demo.hold(!allowedMotion());
    if (reduced.matches) pauseEffects(); else manual();
    rendererUI(); invalidate();
  });
  listen(document, "visibilitychange", () => {
    demo.hold(!allowedMotion());
    if (document.hidden) { pauseEffects(); clearTimeout(ageTimer); press = null; }
    else { expire(); manual(); }
    defenseUI();
  });
  function historyChanged() {
    const hState = fragment();
    if (!hState) return;
    if (!hState.id || !inspect(hState.id, null, false, false)) closeInspector(false);
  }
  listen(window, "popstate", historyChanged);
  listen(window, "hashchange", historyChanged);
  const observer = new ResizeObserver(() => { flat.resize(); gpu?.resize(); invalidate(); });
  observer.observe(graph);

  function nodeScreenPos(id) {
    if (!scene || !g || !byId(id)) return null;
    const visSet = new Set(rowsVisible().map(n => n.id));
    const pt = g.points.get(id);
    if (gpu) {
      const rect = canvas.getBoundingClientRect();
      const [sx, sy, sz] = gpu.screen(pt);
      const visible = visSet.has(id) && sz > -1 && sz < 1 && sx >= 0 && sx <= rect.width && sy >= 0 && sy <= rect.height;
      return {x:rect.left + sx, y:rect.top + sy, visible};
    }
    const rect = diagram.getBoundingClientRect();
    const [sx, sy] = flat.screen(pt);
    const visible = visSet.has(id) && sx >= 0 && sx <= rect.width && sy >= 0 && sy <= rect.height;
    return {x:rect.left + sx, y:rect.top + sy, visible};
  }

  const probe = Object.freeze({
    screen: id => nodeScreenPos(id),
    stats: () => ({
      frames:totalFrames,
      view,
      demo:demo.mode,
      demoActive:demo.activeCount(performance.now()),
      camera:{distance:gpu ? gpu.cameraInfo().distance : flat.viewBox[2]},
      labels:overlay.count(),
      selected:chosen,
      defense:{spaceFx, intruders:drill.sample(performance.now()).map(i => ({
        direction:i.direction, debris:i.after >= 0 && i.after < 1900 ? i.shards.length : 0,
        approaching:i.after < 0
      })), next:drill.next, history:drill.history.length}
    })
  });
  globalThis.topologyProbe = probe;
  window.__topologyQA = Object.freeze({
    ready: () => Boolean(scene && totalFrames > 0 && (!want3D || failed || gpu !== null)),
    selected: () => chosen,
    nodeScreenPos: id => nodeScreenPos(id),
    nodeIds: () => rowsVisible().map(n => n.id),
    triggerBurst: () => triggerBurst(),
    mode: () => view
  });

  rendererUI();
  install(initial);
  const target = fragment()?.id;
  if (target) inspect(target, null, false, false);
  return Object.freeze({
    install, pushActivity, triggerAttack,
    setMode: mode => chooseMode(mode === "3d"),
    mode: () => view,
    refreshConsole: () => { if (!$("console").hidden) colorConsole(); },
    pushTelemetryEvent: value => telemetry.push(value),
    clearTelemetry: () => telemetry.disconnect(),
    telemetryStatus: () => telemetry.status(),
    setDemoMode: on => { if (demo.enabled !== Boolean(on)) toggleDemo(); },
    destroy() {
      lifetime.abort(); observer.disconnect(); stopFrames(); clearIdle();
      clearTimeout(deadline); clearTimeout(ageTimer);
      gpu?.dispose(); gpu = null;
      if (globalThis.topologyProbe === probe) {
        delete globalThis.topologyProbe; delete window.__topologyQA;
      }
    }
  });
}


window.SwarmEngine = Object.freeze({start, scene:C.swarmView, pulse});
})();
