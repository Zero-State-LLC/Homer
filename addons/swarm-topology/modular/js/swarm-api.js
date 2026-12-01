
(() => {
  'use strict';
  const policy = JSON.parse('\u007b\u0022\u006e\u0065\u0065\u0064\u006c\u0065\u0073\u0022\u003a\u005b\u0022\u0062\u0075\u007a\u007a\u0022\u002c\u0022\u006a\u006f\u0076\u0069\u0061\u006e\u0022\u002c\u0022\u006c\u0061\u0072\u0070\u0022\u002c\u0022\u0074\u0061\u0069\u006c\u0073\u0063\u0061\u006c\u0065\u0022\u002c\u0022\u0065\u006e\u0038\u0022\u005d\u002c\u0022\u0070\u0061\u0074\u0074\u0065\u0072\u006e\u0073\u0022\u003a\u005b\u005b\u0022\u005c\u005c\u0062\u0031\u0030\u005c\u005c\u002e\u005c\u005c\u0064\u007b\u0031\u002c\u0033\u007d\u005c\u005c\u002e\u005c\u005c\u0064\u007b\u0031\u002c\u0033\u007d\u005c\u005c\u002e\u005c\u005c\u0064\u007b\u0031\u002c\u0033\u007d\u005c\u005c\u0062\u0022\u002c\u0022\u0022\u002c\u0066\u0061\u006c\u0073\u0065\u005d\u002c\u005b\u0022\u005c\u005c\u0062\u0031\u0037\u0032\u005c\u005c\u002e\u0028\u0031\u005b\u0036\u002d\u0039\u005d\u007c\u0032\u005c\u005c\u0064\u007c\u0033\u005b\u0030\u002d\u0031\u005d\u0029\u005c\u005c\u002e\u005c\u005c\u0064\u007b\u0031\u002c\u0033\u007d\u005c\u005c\u002e\u005c\u005c\u0064\u007b\u0031\u002c\u0033\u007d\u005c\u005c\u0062\u0022\u002c\u0022\u0022\u002c\u0066\u0061\u006c\u0073\u0065\u005d\u002c\u005b\u0022\u005c\u005c\u0062\u0031\u0039\u0032\u005c\u005c\u002e\u0031\u0036\u0038\u005c\u005c\u002e\u005c\u005c\u0064\u007b\u0031\u002c\u0033\u007d\u005c\u005c\u002e\u005c\u005c\u0064\u007b\u0031\u002c\u0033\u007d\u005c\u005c\u0062\u0022\u002c\u0022\u0022\u002c\u0066\u0061\u006c\u0073\u0065\u005d\u002c\u005b\u0022\u005c\u005c\u0062\u0031\u0030\u0030\u005c\u005c\u002e\u0028\u0036\u005b\u0034\u002d\u0039\u005d\u007c\u005b\u0037\u002d\u0039\u005d\u005c\u005c\u0064\u007c\u0031\u005b\u0030\u002d\u0031\u005d\u005c\u005c\u0064\u007c\u0031\u0032\u005b\u0030\u002d\u0037\u005d\u0029\u005c\u005c\u002e\u005c\u005c\u0064\u007b\u0031\u002c\u0033\u007d\u005c\u005c\u002e\u005c\u005c\u0064\u007b\u0031\u002c\u0033\u007d\u005c\u005c\u0062\u0022\u002c\u0022\u0022\u002c\u0066\u0061\u006c\u0073\u0065\u005d\u002c\u005b\u0022\u005c\u005c\u002e\u0074\u0073\u005c\u005c\u002e\u006e\u0065\u0074\u005c\u005c\u0062\u0022\u002c\u0022\u0069\u0022\u002c\u0066\u0061\u006c\u0073\u0065\u005d\u002c\u005b\u0022\u005c\u005c\u0062\u0028\u003f\u003a\u0066\u0063\u007c\u0066\u0064\u0029\u005b\u0030\u002d\u0039\u0061\u002d\u0066\u005d\u007b\u0032\u007d\u003a\u005b\u0030\u002d\u0039\u0061\u002d\u0066\u003a\u005d\u002a\u0022\u002c\u0022\u0069\u0022\u002c\u0066\u0061\u006c\u0073\u0065\u005d\u002c\u005b\u0022\u0066\u0064\u0037\u0061\u003a\u0031\u0031\u0035\u0063\u003a\u0061\u0031\u0065\u0030\u003a\u0022\u002c\u0022\u0069\u0022\u002c\u0066\u0061\u006c\u0073\u0065\u005d\u002c\u005b\u0022\u005c\u005c\u002e\u006c\u006f\u0063\u0061\u006c\u005c\u005c\u0062\u0022\u002c\u0022\u0069\u0022\u002c\u0066\u0061\u006c\u0073\u0065\u005d\u002c\u005b\u0022\u002f\u0055\u0073\u0065\u0072\u0073\u002f\u0022\u002c\u0022\u0069\u0022\u002c\u0066\u0061\u006c\u0073\u0065\u005d\u002c\u005b\u0022\u002f\u0068\u006f\u006d\u0065\u002f\u0022\u002c\u0022\u0069\u0022\u002c\u0066\u0061\u006c\u0073\u0065\u005d\u002c\u005b\u0022\u007e\u002f\u0022\u002c\u0022\u0022\u002c\u0066\u0061\u006c\u0073\u0065\u005d\u002c\u005b\u0022\u005c\u005c\u005c\u005c\u002f\u0055\u0073\u0065\u0072\u0073\u005c\u005c\u005c\u005c\u002f\u0022\u002c\u0022\u0022\u002c\u0066\u0061\u006c\u0073\u0065\u005d\u002c\u005b\u0022\u005c\u005c\u005c\u005c\u002f\u0068\u006f\u006d\u0065\u005c\u005c\u005c\u005c\u002f\u0022\u002c\u0022\u0022\u002c\u0066\u0061\u006c\u0073\u0065\u005d\u002c\u005b\u0022\u005c\u005c\u0062\u006d\u0031\u005c\u005c\u0062\u0022\u002c\u0022\u0069\u0022\u002c\u0074\u0072\u0075\u0065\u005d\u005d\u002c\u0022\u0073\u0069\u006e\u006b\u0073\u0022\u003a\u005b\u0022\u005c\u005c\u0062\u0065\u0076\u0061\u006c\u005c\u005c\u0073\u002a\u005c\u005c\u0028\u0022\u002c\u0022\u005c\u005c\u0062\u0046\u0075\u006e\u0063\u0074\u0069\u006f\u006e\u005c\u005c\u0073\u002a\u005c\u005c\u0028\u0022\u002c\u0022\u0069\u006e\u006e\u0065\u0072\u0048\u0054\u004d\u004c\u0022\u002c\u0022\u006f\u0075\u0074\u0065\u0072\u0048\u0054\u004d\u004c\u0022\u002c\u0022\u0069\u006e\u0073\u0065\u0072\u0074\u0041\u0064\u006a\u0061\u0063\u0065\u006e\u0074\u0048\u0054\u004d\u004c\u0022\u002c\u0022\u005c\u005c\u0062\u0064\u006f\u0063\u0075\u006d\u0065\u006e\u0074\u005c\u005c\u0073\u002a\u0028\u003f\u003a\u005c\u005c\u002e\u005c\u005c\u0073\u002a\u0077\u0072\u0069\u0074\u0065\u0028\u003f\u003a\u006c\u006e\u0029\u003f\u005c\u005c\u0062\u007c\u005c\u005c\u005b\u005c\u005c\u0073\u002a\u005b\u0027\u005c\u005c\u005c\u0022\u005d\u0077\u0072\u0069\u0074\u0065\u0028\u003f\u003a\u006c\u006e\u0029\u003f\u005b\u0027\u005c\u005c\u005c\u0022\u005d\u005c\u005c\u0073\u002a\u005c\u005c\u005d\u0029\u0022\u002c\u0022\u005c\u005c\u0062\u0073\u0065\u0074\u0028\u003f\u003a\u0054\u0069\u006d\u0065\u006f\u0075\u0074\u007c\u0049\u006e\u0074\u0065\u0072\u0076\u0061\u006c\u0029\u005c\u005c\u0073\u002a\u005c\u005c\u0028\u005c\u005c\u0073\u002a\u005b\u0027\u005c\u005c\u005c\u0022\u0060\u005d\u0022\u005d\u002c\u0022\u0068\u0061\u0073\u0068\u0022\u003a\u0022\u0073\u0068\u0061\u0032\u0035\u0036\u002d\u005b\u0041\u002d\u005a\u0061\u002d\u007a\u0030\u002d\u0039\u002b\u002f\u003d\u005d\u002b\u0022\u002c\u0022\u0074\u0069\u006d\u0065\u0073\u0074\u0061\u006d\u0070\u0022\u003a\u0022\u005b\u0030\u002d\u0039\u005d\u007b\u0034\u007d\u002d\u005b\u0030\u002d\u0039\u005d\u007b\u0032\u007d\u002d\u005b\u0030\u002d\u0039\u005d\u007b\u0032\u007d\u0054\u005b\u0030\u002d\u0039\u005d\u007b\u0032\u007d\u003a\u005b\u0030\u002d\u0039\u005d\u007b\u0032\u007d\u003a\u005b\u0030\u002d\u0039\u005d\u007b\u0032\u007d\u0028\u003f\u003a\u005c\u005c\u002e\u005b\u0030\u002d\u0039\u005d\u002b\u0029\u003f\u005a\u0022\u002c\u0022\u0072\u006f\u006f\u0074\u0022\u003a\u005b\u0022\u0073\u0063\u0068\u0065\u006d\u0061\u005f\u0076\u0065\u0072\u0073\u0069\u006f\u006e\u0022\u002c\u0022\u006b\u0069\u006e\u0064\u0022\u002c\u0022\u0073\u006f\u0075\u0072\u0063\u0065\u0022\u002c\u0022\u0070\u0072\u006f\u0076\u0065\u006e\u0061\u006e\u0063\u0065\u005f\u006d\u006f\u0064\u0065\u0022\u002c\u0022\u006f\u0062\u0073\u0065\u0072\u0076\u0061\u0074\u0069\u006f\u006e\u005f\u0075\u0074\u0063\u0022\u002c\u0022\u0066\u0072\u0065\u0073\u0068\u006e\u0065\u0073\u0073\u0022\u002c\u0022\u006e\u006f\u0064\u0065\u0073\u0022\u002c\u0022\u0065\u0064\u0067\u0065\u0073\u0022\u002c\u0022\u0065\u0076\u0065\u006e\u0074\u0073\u0022\u005d\u002c\u0022\u006e\u006f\u0064\u0065\u0022\u003a\u005b\u0022\u0069\u0064\u0022\u002c\u0022\u006c\u0061\u0062\u0065\u006c\u0022\u002c\u0022\u006b\u0069\u006e\u0064\u0022\u002c\u0022\u0073\u0074\u0061\u0074\u0075\u0073\u0022\u002c\u0022\u0066\u0072\u0065\u0073\u0068\u006e\u0065\u0073\u0073\u0022\u005d\u002c\u0022\u0065\u0064\u0067\u0065\u0022\u003a\u005b\u0022\u0073\u006f\u0075\u0072\u0063\u0065\u0022\u002c\u0022\u0074\u0061\u0072\u0067\u0065\u0074\u0022\u002c\u0022\u0065\u0064\u0067\u0065\u005f\u006b\u0069\u006e\u0064\u0022\u002c\u0022\u0064\u0065\u0063\u006c\u0061\u0072\u0065\u0064\u0022\u002c\u0022\u006f\u0062\u0073\u0065\u0072\u0076\u0065\u0064\u0022\u002c\u0022\u0073\u0074\u0061\u0074\u0075\u0073\u0022\u002c\u0022\u0066\u0072\u0065\u0073\u0068\u006e\u0065\u0073\u0073\u0022\u005d\u002c\u0022\u0065\u0076\u0065\u006e\u0074\u0022\u003a\u005b\u0022\u0069\u0064\u0022\u002c\u0022\u006b\u0069\u006e\u0064\u0022\u002c\u0022\u006f\u0062\u0073\u0065\u0072\u0076\u0061\u0074\u0069\u006f\u006e\u005f\u0075\u0074\u0063\u0022\u002c\u0022\u0073\u0075\u0062\u006a\u0065\u0063\u0074\u005f\u0069\u0064\u0022\u002c\u0022\u0073\u0075\u006d\u006d\u0061\u0072\u0079\u0022\u002c\u0022\u0066\u0072\u0065\u0073\u0068\u006e\u0065\u0073\u0073\u0022\u005d\u002c\u0022\u0069\u0067\u006e\u006f\u0072\u0065\u0064\u0022\u003a\u005b\u0022\u0061\u0074\u0074\u0065\u0073\u0074\u0061\u0074\u0069\u006f\u006e\u0022\u002c\u0022\u0062\u0061\u0064\u0067\u0065\u0022\u002c\u0022\u0073\u006f\u0075\u0072\u0063\u0065\u005f\u0062\u0061\u0064\u0067\u0065\u0022\u005d\u002c\u0022\u0073\u0074\u0061\u0074\u0075\u0073\u0065\u0073\u0022\u003a\u005b\u0022\u0061\u0063\u0074\u0069\u0076\u0065\u0022\u002c\u0022\u0064\u0065\u0067\u0072\u0061\u0064\u0065\u0064\u0022\u002c\u0022\u0073\u0074\u0061\u006e\u0064\u0062\u0079\u0022\u002c\u0022\u0064\u0069\u0073\u0063\u006f\u006e\u006e\u0065\u0063\u0074\u0065\u0064\u0022\u002c\u0022\u0075\u006e\u006b\u006e\u006f\u0077\u006e\u0022\u005d\u002c\u0022\u0066\u0072\u0065\u0073\u0068\u006e\u0065\u0073\u0073\u0022\u003a\u005b\u0022\u0063\u0075\u0072\u0072\u0065\u006e\u0074\u0022\u002c\u0022\u0073\u0074\u0061\u006c\u0065\u0022\u002c\u0022\u0075\u006e\u006b\u006e\u006f\u0077\u006e\u0022\u005d\u002c\u0022\u006b\u0069\u006e\u0064\u0073\u0022\u003a\u005b\u0022\u0069\u006e\u0067\u0072\u0065\u0073\u0073\u0022\u002c\u0022\u0062\u0072\u006f\u006b\u0065\u0072\u0022\u002c\u0022\u0077\u006f\u0072\u006b\u0065\u0072\u0022\u002c\u0022\u0073\u0074\u006f\u0072\u0065\u0022\u002c\u0022\u0065\u0078\u0074\u0065\u0072\u006e\u0061\u006c\u0022\u002c\u0022\u0067\u0061\u0074\u0065\u0022\u005d\u002c\u0022\u0073\u006f\u0075\u0072\u0063\u0065\u0073\u0022\u003a\u007b\u0022\u0073\u0074\u0061\u0067\u0065\u0064\u005f\u0064\u0065\u006d\u006f\u0022\u003a\u0022\u0073\u0074\u0061\u0074\u0069\u0063\u005f\u0070\u0069\u006e\u0022\u002c\u0022\u006c\u0069\u0076\u0065\u005f\u0061\u0070\u0069\u0022\u003a\u0022\u006c\u0069\u0076\u0065\u005f\u0066\u0065\u0065\u0064\u0022\u007d\u002c\u0022\u006d\u0061\u0078\u0045\u0076\u0065\u006e\u0074\u0073\u0022\u003a\u0031\u0032\u0038\u002c\u0022\u006d\u0061\u0078\u0042\u0079\u0074\u0065\u0073\u0022\u003a\u0034\u0030\u0039\u0036\u007d');
  const forbidden = policy.needles.map(value => value.toLowerCase());
  const patterns = policy.patterns.map(([pattern, flags, maskHash]) => [new RegExp(pattern, flags), maskHash]);
  const sinks = policy.sinks.map(pattern => new RegExp(pattern));
  const hash = new RegExp(policy.hash, 'g');
  const encoder = new TextEncoder();
  const {root, node, edge, event, ignored, statuses, freshness, kinds, sources, maxBytes} = policy;
  const empty = Object.freeze({schema_version: 1, kind: 'SwarmTopologySnapshot', source: 'staged_demo',
    provenance_mode: 'static_pin', observation_utc: null, freshness: 'unknown',
    nodes: Object.freeze([]), edges: Object.freeze([]), events: Object.freeze([])});
  const own = (value, key) => Object.hasOwn(value, key);
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const fields = (value, keys, omit = []) => record(value) &&
    keys.every(key => own(value, key)) && Object.keys(value).every(key => keys.includes(key) || omit.includes(key));
  const project = (value, keys) => Object.freeze(Object.fromEntries(keys.map(key => [key, value[key]])));
  const safe = value => {
    const lower = value.toLowerCase();
    const masked = value.replace(hash, ' ');
    return !forbidden.some(needle => lower.includes(needle)) &&
      !patterns.some(([pattern, maskHash]) => pattern.test(maskHash ? masked : value)) &&
      !sinks.some(pattern => pattern.test(value));
  };
  const text = value => typeof value === 'string' && value.length > 0 &&
    !/[\uD800-\uDFFF]/u.test(value) && safe(value);
  const token = value => text(value) && !/[:\x00-\x20]/.test(value);
  const timestampPattern = new RegExp(policy.timestamp);
  const time = value => {
    if (value === null) return true;
    if (typeof value !== 'string' || !timestampPattern.test(value) || value.startsWith('0000')) return false;
    const parsed = new Date(value);
    return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 19) === value.slice(0, 19);
  };
  const edgeId = edge => [edge.source, edge.target, edge.edge_kind].join(':');
  const edgeLabel = edge => edge.source + ' → ' + edge.target + ' / ' + edge.edge_kind;
  const eventFor = (value, nodeIds, edgeIds) => {
    if (!fields(value, event, ignored) || !text(value.id) || !text(value.summary) ||
        !time(value.observation_utc) || !freshness.includes(value.freshness)) return null;
    const {kind, subject_id: subject} = value;
    if (!((kind === 'feed' && subject === null) || (kind === 'node' && nodeIds.has(subject)) ||
          (kind === 'edge' && edgeIds.has(subject)))) return null;
    const result = project(value, event);
    const json = JSON.stringify(result);
    return safe(json) && encoder.encode(json).byteLength <= maxBytes ? result : null;
  };
  const validate = value => {
    if (!fields(value, root, ignored) || value.schema_version !== 1 || value.kind !== empty.kind ||
        typeof value.source !== 'string' || !own(sources, value.source) || sources[value.source] !== value.provenance_mode ||
        !freshness.includes(value.freshness) || !time(value.observation_utc) ||
        (value.source === 'staged_demo' && value.observation_utc === null && value.freshness !== 'unknown') ||
        !['nodes', 'edges', 'events'].every(key => Array.isArray(value[key]))) return null;
    const nodeIds = new Set(), edgeIds = new Set(), eventIds = new Set();
    const nodes = [], edges = [], events = [];
    for (const item of value.nodes) {
      if (!fields(item, node) || !token(item.id) || nodeIds.has(item.id) || !text(item.label) ||
          !kinds.includes(item.kind) || !statuses.includes(item.status) || !freshness.includes(item.freshness)) return null;
      nodeIds.add(item.id);
      nodes.push(project(item, node));
    }
    for (const item of value.edges) {
      if (!fields(item, edge) || !nodeIds.has(item.source) || !nodeIds.has(item.target) ||
          !token(item.edge_kind) || typeof item.declared !== 'boolean' || typeof item.observed !== 'boolean' ||
          !statuses.includes(item.status) || !freshness.includes(item.freshness)) return null;
      const id = edgeId(item);
      if (edgeIds.has(id) || !safe(id)) return null;
      edgeIds.add(id);
      edges.push(project(item, edge));
    }
    for (const item of value.events) {
      const checked = eventFor(item, nodeIds, edgeIds);
      if (!checked || eventIds.has(checked.id)) return null;
      eventIds.add(checked.id);
      events.push(checked);
    }
    const result = Object.freeze({...project(value, root),
      nodes: Object.freeze(nodes), edges: Object.freeze(edges), events: Object.freeze(events)});
    return safe(JSON.stringify(result)) ? {snapshot: result, nodeIds, edgeIds} : null;
  };
  window.SwarmManifest = Object.freeze({validate, eventFor, edgeId, empty, safe, maxEvents: policy.maxEvents, time});
})();

(() => {
  'use strict';
  const cap = 1572864;
  const protocols = new Set(['http:', 'https:', 'ws:', 'wss:']);
  const transports = ['auto', 'sse', 'ws', 'poll'];
  const pins = new Set([]);
  const counterpart = {'http:': 'ws:', 'https:': 'wss:', 'ws:': 'http:', 'wss:': 'https:'};
  const correspondingUrl = url => {
    const derived = new URL(url.href);
    derived.protocol = counterpart[url.protocol];
    return pins.has(derived.origin) ? derived : null;
  };
  function options(input) {
    if (!input || typeof input.url !== 'string') return null;
    const {transport = 'auto', intervalMs = 5000, headers = {}} = input;
    if (!transports.includes(transport) || !headers || ![null, Object.prototype].includes(Object.getPrototypeOf(headers)) ||
        Object.values(headers).some(value => typeof value !== 'string')) return null;
    if ((transport === 'sse' || transport === 'ws') && Object.keys(headers).length) return null;
    if ((transport === 'auto' || transport === 'poll') &&
        (!Number.isInteger(intervalMs) || intervalMs < 1000 || intervalMs > 300000)) return null;
    let url, requestHeaders;
    try {
      url = new URL(input.url);
      requestHeaders = new Headers(headers);
    } catch { return null; }
    if (!protocols.has(url.protocol) || !pins.has(url.origin) || url.username || url.password) return null;
    url.hash = '';
    const isWeb = url.protocol === 'http:' || url.protocol === 'https:';
    const web = isWeb ? url : correspondingUrl(url);
    const socket = isWeb ? correspondingUrl(url) : url;
    const candidates = [
      ...(web ? [['sse', web]] : []), ...(socket ? [['ws', socket]] : []), ...(web ? [['poll', web]] : []),
    ].filter(([kind]) => transport === 'auto' || transport === kind);
    return candidates.length ? {candidates, intervalMs, requestHeaders} : null;
  }
  function open({candidates, intervalMs, requestHeaders}, callbacks) {
    let cursor = 0, stop = null, generation = 0, closed = false;
    function next() {
      if (closed) return;
      const ticket = ++generation;
      stop?.();
      stop = null;
      callbacks.clear();
      if (closed || cursor === candidates.length) return;
      const [kind, url] = candidates[cursor++];
      const isCurrent = () => !closed && ticket === generation;
      const receive = value => {
        if (!isCurrent() || typeof value !== "string" || value.length > cap) return;
        try { callbacks.receive(JSON.parse(value)); } catch { /* Keep the last accepted state. */ }
      };
      const opened = () => { if (isCurrent()) callbacks.open(); };
      const failed = () => { if (isCurrent()) next(); };
      try {
        if (kind === 'sse') {
          const stream = new EventSource(url.href);
          stop = () => stream.close();
          stream.addEventListener('open', opened);
          stream.addEventListener('message', event => receive(event.data));
          stream.addEventListener('error', failed);
        } else if (kind === 'ws') {
          const socket = new WebSocket(url.href);
          stop = () => socket.close();
          socket.addEventListener('open', opened);
          socket.addEventListener('message', event => receive(event.data));
          socket.addEventListener('close', failed);
          socket.addEventListener('error', failed);
        } else {
          let timer;
          const abort = new AbortController();
          stop = () => { clearTimeout(timer); abort.abort(); };
          const poll = async () => {
            try {
              const response = await fetch(url.href, {headers: requestHeaders, credentials: 'omit',
                redirect: 'error', cache: 'no-store', signal: abort.signal});
              if (!response.ok) throw new Error('Feed response rejected');
              const body = await readBody(response);
              opened();
              receive(body);
            } catch {
              if (isCurrent()) callbacks.clear();
            }
            if (isCurrent()) timer = setTimeout(poll, intervalMs);
          };
          void poll();
        }
      } catch { failed(); }
    }
    next();
    return () => {
      if (closed) return;
      closed = true;
      ++generation;
      stop?.();
      callbacks.clear();
    };
  }
  async function readBody(response) {
    if (!response.body) throw new Error("Feed response missing a body");
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let size = 0, text = "";
    try {
      while (true) {
        const {value, done} = await reader.read();
        if (done) return text + decoder.decode();
        size += value.byteLength;
        if (size > cap) throw new Error("Feed response exceeds size limit");
        text += decoder.decode(value, {stream:true});
      }
    } finally { await reader.cancel(); }
  }
  function attach(adapter, callbacks) {
    if (!adapter || adapter.kind !== 'topology-feed-adapter' || !Object.hasOwn(adapter, 'source') ||
        typeof adapter.getSnapshot !== 'function' || typeof adapter.subscribe !== 'function') return null;
    const source = adapter.source;
    if (!['staged_demo', 'live_api'].includes(source)) return null;
    const snapshot = adapter.getSnapshot();
    let closed = false;
    const unsubscribe = adapter.subscribe(value => { if (!closed) callbacks.receive(value); });
    if (typeof unsubscribe !== 'function') { closed = true; return null; }
    return {snapshot, source, close() {
      if (closed) return;
      closed = true;
      unsubscribe();
    }};
  }
  window.SwarmFeed = Object.freeze({options, open, attach});
})();

(() => {
  "use strict";
  const schema = window.SwarmManifest, feed = window.SwarmFeed, engine = window.SwarmEngine;
  const defaults = {"schema_version":1,"kind":"SwarmTopologySnapshot","source":"staged_demo","provenance_mode":"static_pin","observation_utc":null,"freshness":"unknown","nodes":[{"id":"swarm-core","label":"Swarm Coordinator Core","kind":"broker","status":"unknown","freshness":"unknown"},{"id":"swarm-relay","label":"Swarm Relay","kind":"broker","status":"unknown","freshness":"unknown"},{"id":"swarm-router","label":"Swarm Router","kind":"broker","status":"unknown","freshness":"unknown"},{"id":"swarm-scheduler","label":"Swarm Scheduler","kind":"broker","status":"unknown","freshness":"unknown"},{"id":"swarm-message-bus","label":"Swarm Message Bus","kind":"broker","status":"unknown","freshness":"unknown"},{"id":"swarm-ledger","label":"Swarm Ledger","kind":"broker","status":"unknown","freshness":"unknown"},{"id":"swarm-consensus","label":"Swarm Consensus","kind":"broker","status":"unknown","freshness":"unknown"},{"id":"swarm-worker-pod-alpha","label":"Swarm Worker Pod Alpha","kind":"worker","status":"unknown","freshness":"unknown"},{"id":"swarm-worker-pod-beta","label":"Swarm Worker Pod Beta","kind":"worker","status":"unknown","freshness":"unknown"},{"id":"swarm-worker-pod-gamma","label":"Swarm Worker Pod Gamma","kind":"worker","status":"unknown","freshness":"unknown"},{"id":"swarm-skills","label":"Swarm Skills","kind":"worker","status":"unknown","freshness":"unknown"},{"id":"swarm-plugins","label":"Swarm Plugins","kind":"worker","status":"unknown","freshness":"unknown"},{"id":"swarm-memory","label":"Swarm Memory","kind":"worker","status":"unknown","freshness":"unknown"},{"id":"swarm-sandbox","label":"Swarm Sandbox","kind":"worker","status":"unknown","freshness":"unknown"},{"id":"swarm-vector-index","label":"Swarm Vector Index","kind":"worker","status":"unknown","freshness":"unknown"},{"id":"swarm-channel-router","label":"Swarm Channel Router","kind":"ingress","status":"unknown","freshness":"unknown"},{"id":"swarm-channel-durable-object","label":"Swarm Channel Durable Object","kind":"ingress","status":"unknown","freshness":"unknown"},{"id":"swarm-message-ingress","label":"Swarm Message Ingress","kind":"ingress","status":"unknown","freshness":"unknown"},{"id":"swarm-channel-registry","label":"Swarm Channel Registry","kind":"ingress","status":"unknown","freshness":"unknown"},{"id":"swarm-stream-publisher","label":"Swarm Stream Publisher","kind":"ingress","status":"unknown","freshness":"unknown"},{"id":"swarm-delivery-queue","label":"Swarm Delivery Queue","kind":"ingress","status":"unknown","freshness":"unknown"},{"id":"swarm-gateway","label":"Swarm Gateway","kind":"gate","status":"unknown","freshness":"unknown"},{"id":"swarm-allowlist","label":"Swarm Allowlist","kind":"gate","status":"unknown","freshness":"unknown"},{"id":"swarm-rate-limiter","label":"Swarm Rate Limiter","kind":"gate","status":"unknown","freshness":"unknown"},{"id":"swarm-egress-guard","label":"Swarm Egress Guard","kind":"gate","status":"unknown","freshness":"unknown"},{"id":"swarm-collector","label":"Swarm Collector","kind":"gate","status":"unknown","freshness":"unknown"},{"id":"swarm-audit","label":"Swarm Audit","kind":"gate","status":"unknown","freshness":"unknown"},{"id":"swarm-health","label":"Swarm Health","kind":"gate","status":"unknown","freshness":"unknown"}],"edges":[{"source":"swarm-core","target":"swarm-relay","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-core","target":"swarm-router","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-core","target":"swarm-scheduler","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-core","target":"swarm-message-bus","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-core","target":"swarm-ledger","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-core","target":"swarm-consensus","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-scheduler","target":"swarm-worker-pod-alpha","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-router","target":"swarm-worker-pod-beta","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-scheduler","target":"swarm-worker-pod-gamma","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-relay","target":"swarm-skills","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-scheduler","target":"swarm-plugins","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-router","target":"swarm-memory","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-scheduler","target":"swarm-sandbox","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-relay","target":"swarm-vector-index","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-router","target":"swarm-channel-router","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-ledger","target":"swarm-channel-durable-object","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-message-bus","target":"swarm-message-ingress","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-consensus","target":"swarm-channel-registry","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-router","target":"swarm-stream-publisher","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-ledger","target":"swarm-delivery-queue","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-channel-router","target":"swarm-gateway","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-gateway","target":"swarm-allowlist","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-gateway","target":"swarm-rate-limiter","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-channel-registry","target":"swarm-egress-guard","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-stream-publisher","target":"swarm-collector","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-ledger","target":"swarm-audit","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-consensus","target":"swarm-health","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"}],"events":[]};
  const publicNodes = new Map(engine.scene.nodes.map(node => [node.id, node]));
  const publicEdges = new Map(engine.scene.edges.map(edge => [edge.id, edge]));
  const kinds = {ingress:"channels", broker:"relay", worker:"workers", store:"relay", external:"perimeter", gate:"perimeter"};
  const palette = {core:"core-gold", relay:"provider-violet", workers:"projection-teal",
    channels:"gateway-ice", perimeter:"governance-amber"};
  const levels = {active:"ok", degraded:"warn", standby:"unknown", disconnected:"crit", unknown:"unknown"};
  const pods = engine.scene.nodes.filter(node => node.short_label.startsWith("Worker Pod")).map(node => node.id);
  const plugins = new Map(), subscribers = new Set(), activities = new Map();
  const hookNames = new Set(["onMount", "onSnapshot", "onEvent", "onModeChange", "onSelection", "onDestroy"]);
  const shell = [...document.body.children].filter(element => element.tagName !== "SCRIPT");
  const template = shell.map(element => element.cloneNode(true));
  const hostLayout = new CSSStyleSheet();
  hostLayout.replaceSync(".swarm-host{display:flex;flex-direction:column;height:100dvh;overflow:hidden}");
  let current = null, sequence = 0;

  function notify(name, ...args) {
    for (const plugin of [...plugins.values()]) {
      try { plugin[name]?.(...args); } catch { /* Keep other plugins and the controller running. */ }
    }
  }
  function check(value) {
    try { return schema.validate(value); } catch { return null; }
  }
  function publish(value) {
    for (const receive of [...subscribers]) {
      try { receive(value); } catch { /* Subscribers are independent. */ }
    }
  }
  const isLive = state => state.data.snapshot.source === "live_api" &&
    state.data.snapshot.provenance_mode === "live_feed" && state.attestation?.value === "live_api";
  const sourceText = state => isLive(state) ? "LIVE API" : "STAGED DEMO";
  function paintBadge(state) {
    if (current !== state) return;
    const badge = state.container.querySelector("#source-badge");
    if (!badge) return;
    badge.dataset.sourceBadge = isLive(state) ? "live_api" : "staged_demo";
    badge.textContent = sourceText(state);
    state.controller?.refreshConsole();
  }

  function sceneFor(snapshot) {
    const at = snapshot.observation_utc ? Date.parse(snapshot.observation_utc) : Date.now();
    const iso = value => new Date(value).toISOString().replace(".000Z", "Z");
    const times = freshness => snapshot.observation_utc && freshness !== "unknown" ?
      {observed_utc:iso(at), stale_after_utc:iso(freshness === "current" ? at + 600000 : at)} :
      {observed_utc:"unknown", stale_after_utc:"unknown"};
    const rootId = snapshot.nodes.find(node => node.id === engine.scene.root_id)?.id ??
      snapshot.nodes.find(node => node.kind === "broker")?.id ?? snapshot.nodes[0]?.id ?? null;
    const zones = new Map();
    const nodes = snapshot.nodes.map((node, i) => {
      const original = publicNodes.get(node.id);
      const ring = node.id === rootId ? "core" : original?.ring ?? kinds[node.kind];
      zones.set(node.id, ring);
      const status = levels[node.status], active = node.status === "active";
      const fresh = node.freshness === "unknown" ? original?.freshness ?? "unknown" : node.freshness;
      const activity = {status, load:active ? "mid" : "unknown", freshness:fresh,
        active_count:active ? 1 : -1, depth:-1, arrival_count:-1, activity_epoch:-1, ...times(fresh)};
      return {
        ...original, ...activity, id:node.id, label:node.label,
        short_label:node.label === original?.label ? original.short_label : node.label,
        ring, sector:ring, domain:"the-swarm", kind:original?.kind ?? node.kind, host:"shared",
        angle_deg:original?.angle_deg ?? Math.round(i * 137.508) % 360,
        elevation_units:original?.elevation_units ?? 120 - i % 7 * 40,
        shell_tilt_deg:original?.shell_tilt_deg ?? 22, color_role:palette[ring],
        origin:"homer", architecture_state:"declared", default_disabled:false,
        boundary_id:original?.boundary_id ?? "none", pulse_intensity:engine.pulse(activity)
      };
    });
    const edges = snapshot.edges.map(edge => {
      const id = schema.edgeId(edge), original = publicEdges.get(id);
      const eligible = edge.observed && edge.freshness === "current" && Boolean(snapshot.observation_utc);
      return {...original, ...times(edge.freshness), id, source:edge.source, target:edge.target,
        kind:edge.edge_kind, source_zone:zones.get(edge.source), target_zone:zones.get(edge.target),
        origin:"homer", host:"shared", architecture_state:edge.declared ? "declared" : "observed",
        evidence:edge.observed ? edge.freshness : "declared", packet_eligible:eligible, rate_per_minute:eligible ? 1 : -1};
    });
    const boundaries = engine.scene.boundaries.flatMap(boundary => {
      const count = nodes.filter(node => node.boundary_id === boundary.id).length;
      return count ? [{...boundary, member_count:count}] : [];
    });
    return {...engine.scene, root_id:rootId, nodes, edges, boundaries, node_count:nodes.length,
      swarm_node_count:nodes.length, edge_count:edges.length, boundary_count:boundaries.length, observed_utc:iso(at)};
  }

  function podFor(id) {
    if (typeof id !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) return null;
    let index = 0;
    for (const character of id) index = (Math.imul(index, 31) + character.charCodeAt(0)) >>> 0;
    return pods[index % pods.length];
  }
  const timestamp = value => typeof value === "string" && schema.time(value) ? value : null;
  function homerEvent(event, nodeIds) {
    if (event?.contract !== "home.activity-event/v3" || typeof event.eventKey !== "string" ||
        !event.eventKey || event.eventKey.length > 260) return null;
    const slot = podFor(event.data?.machineId), subject = nodeIds.has(slot) ? slot : null;
    const when = timestamp(event.occurredAt);
    const number = activities.get(event.eventKey) ?? ++sequence;
    activities.delete(event.eventKey);
    activities.set(event.eventKey, number);
    if (activities.size > schema.maxEvents * 4) activities.delete(activities.keys().next().value);
    const summary = event.kind === "machine.alert_fired" ? "Machine alert fired" :
      event.kind === "machine.alert_cleared" ? "Machine alert cleared" : "Activity recorded";
    return {id:"activity-" + number, kind:subject ? "node" : "feed", observation_utc:when,
      subject_id:subject, summary, freshness:when ? "current" : "unknown"};
  }
  function fromHomerReport(report) {
    const isReport = report?.contract === "home.fleet-report/v1", isActivity = report?.contract === "home.activity-event/v3";
    if ((!isReport && !isActivity) || (isReport && !Array.isArray(report.machines))) return null;
    const base = publicDefault;
    const at = timestamp(isReport ? report.collectedAt : report.occurredAt);
    const freshness = at ? "current" : "unknown", readings = new Map(), seen = new Set();
    const rank = {unknown:0, active:1, degraded:2, disconnected:3};
    const account = (id, status, fresh) => {
      const old = readings.get(id);
      if (!old || rank[status] > rank[old.status] ||
          (status === old.status && fresh === "current")) readings.set(id, {status, freshness:fresh});
    };
    if (isReport) {
      for (const machine of report.machines) {
        const id = machine?.machineId, pod = podFor(id);
        if (!pod || seen.has(id)) return null;
        seen.add(id);
        const status = machine.state === "down" ? "disconnected" : machine.state === "up" ?
          (machine.firing?.length ? "degraded" : "active") : "unknown";
        account(pod, status, timestamp(machine.lastSeenAt) ? (machine.state === "down" ? "stale" : freshness) : "unknown");
      }
      const monitor = {ok:"active", unreachable:"disconnected", metrics_off:"degraded",
        alerts_off:"degraded", shape_changed:"degraded"};
      account("swarm-collector", Object.hasOwn(monitor, report.sparkdash?.state) ?
        monitor[report.sparkdash.state] : "unknown", freshness);
    }
    const reportedEvents = isActivity ? [report] : Array.isArray(report.events) ? report.events.slice(-schema.maxEvents) : [];
    const nodeIds = new Set(base.nodes.map(node => node.id));
    const events = new Map();
    for (const item of reportedEvents) {
      const event = homerEvent(item, nodeIds);
      if (event) events.set(event.id, event);
    }
    if (isReport && Array.isArray(report.diagnostics)) {
      const labels = {collector_gap:"Collection gap", sparkdash_restarted:"Monitor restarted",
        version_changed:"Monitor version changed", events_backlog:"Activity backlog", queue_full:"Queue full"};
      for (const [i, row] of report.diagnostics.slice(-schema.maxEvents).entries()) {
        if (!Object.hasOwn(labels, row?.code)) continue;
        const id = "diagnostic-" + (i + 1), when = timestamp(row.since);
        events.set(id, {id, kind:"feed", observation_utc:when, subject_id:null,
          summary:labels[row.code], freshness:when ? "current" : "unknown"});
      }
    }
    if (isActivity && !events.size) return null;
    const nodes = base.nodes.map(node => ({...node, ...readings.get(node.id)}));
    const edges = base.edges.map(edge => {
      const reading = readings.get(edge.target);
      return reading ? {...edge, ...reading, observed:reading.status === "active"} : edge;
    });
    return check({...base, source:"live_api", provenance_mode:"live_feed", observation_utc:at,
      freshness, nodes, edges, events:[...events.values()]})?.snapshot ?? null;
  }

  function install(state, data, announce = true) {
    state.data = data;
    const events = data.snapshot.events;
    state.queue = events.slice(-schema.maxEvents);
    state.ids = new Set(state.queue.map(event => event.id));
    state.dropped = Math.max(0, events.length - state.queue.length);
    state.controller?.install(sceneFor(data.snapshot));
    paintBadge(state);
    if (announce && current === state) {
      notify("onSnapshot", data.snapshot);
      if (current === state && state.data === data) publish(data.snapshot);
    }
  }
  function setState(snapshot) {
    const data = check(snapshot);
    if (!current || !data) return false;
    install(current, data);
    return true;
  }
  function pushEvent(value) {
    const state = current;
    if (!state) return false;
    let event;
    try {
      const incoming = value?.contract === "home.activity-event/v3" ? homerEvent(value, state.data.nodeIds) : value;
      event = schema.eventFor(incoming, state.data.nodeIds, state.data.edgeIds);
    } catch { return false; }
    if (!event || state.ids.has(event.id)) return false;
    if (state.queue.length >= schema.maxEvents) {
      state.ids.delete(state.queue.shift().id);
      ++state.dropped;
    }
    state.queue.push(event);
    state.ids.add(event.id);
    const target = event.kind === "edge" ?
      state.data.snapshot.edges.find(edge => schema.edgeId(edge) === event.subject_id)?.target : event.subject_id;
    if (target) state.controller.pushActivity({id:target});
    state.controller.refreshConsole();
    notify("onEvent", event);
    if (current === state) publish(event);
    return true;
  }
  function receive(value) {
    if (!current?.live) return;
    if (value?.contract === "home.fleet-report/v1") setState(fromHomerReport(value));
    else if (value?.kind === schema.empty.kind || (value && Object.hasOwn(value, "schema_version"))) setState(value);
    else if (value?.subsystem || value?.telemetry) {
      if (current && isLive(current)) current.controller.pushTelemetryEvent(value);
    } else pushEvent(value);
  }
  function disconnect(state) {
    const close = state.close;
    state.close = null;
    state.attestation = null;
    try { close?.(); } catch { /* A host unsubscribe cannot interrupt teardown. */ }
    state.controller?.clearTelemetry();
    paintBadge(state);
  }
  function connectFeed(input) {
    const state = current;
    if (!state) return null;
    let checked;
    try { checked = feed.options(input); } catch { return null; }
    if (!checked) return null;
    disconnect(state);
    if (current !== state || state.close) return null;
    let closed = false;
    const close = feed.open(checked, {
      open() {
        if (current !== state || closed) return;
        state.attestation = {via:"transport", value:"live_api"};
        paintBadge(state);
      },
      clear() {
        if (current !== state || closed) return;
        state.attestation = null;
        state.controller.clearTelemetry();
        paintBadge(state);
      },
      receive(value) { if (current === state && !closed) receive(value); }
    });
    const finish = () => {
      if (closed) return;
      closed = true;
      if (state.close === finish) {
        state.close = null;
        state.attestation = null;
        state.controller.clearTelemetry();
        paintBadge(state);
      }
      close();
    };
    state.close = finish;
    return finish;
  }
  function attach(state) {
    const buffered = [];
    let connected = false;
    try {
      const adapter = feed.attach(window.__topologyFeed, {receive(value) {
        if (!connected) {
          if (buffered.length < schema.maxEvents) buffered.push(value);
        } else if (current === state) receive(value);
      }});
      if (!adapter) return;
      if (current !== state || state.close) { adapter.close(); return; }
      state.close = adapter.close;
      state.attestation = {via:"adapter", value:adapter.source};
      const data = check(adapter.snapshot);
      if (data) install(state, data);
      else paintBadge(state);
      connected = true;
      for (const value of buffered) if (current === state && state.close === adapter.close) receive(value);
    } catch { disconnect(state); }
  }

  function destroy() {
    const state = current;
    if (!state) return;
    current = null;
    disconnect(state);
    state.controller.destroy();
    if (state.container !== document.body) {
      state.container.classList.remove("swarm-host");
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(sheet => sheet !== hostLayout);
    }
    for (const element of state.elements) element.remove();
    notify("onDestroy");
  }
  function mount(container, opts = {}) {
    if (!(container instanceof HTMLElement) || container.ownerDocument !== document ||
        container === document.documentElement || document.head.contains(container) ||
        current?.elements.some(element => element.contains(container))) return false;
    destroy();
    if (current) return false;
    const initial = check(opts?.snapshot === undefined ? defaults : opts.snapshot);
    const data = initial ?? check(schema.empty);
    const elements = template.map(element => element.cloneNode(true));
    const state = {container, elements, data, queue:[], ids:new Set(), dropped:0, attestation:null, close:null, live:true};
    if (container === document.body) container.append(...elements);
    else {
      container.classList.add("swarm-host");
      container.replaceChildren(...elements);
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, hostLayout];
    }
    current = state;
    install(state, data, false);
    state.controller = engine.start(container, sceneFor(data.snapshot), !initial || opts?.mode === "plain", {
      sourceText: () => sourceText(state),
      latest: () => state.queue.at(-1),
      refresh: () => state.controller.install(sceneFor(state.data.snapshot)),
      live: on => { state.live = on; },
      mode: mode => { if (current === state) notify("onModeChange", mode); },
      select: id => {
        if (current === state) notify("onSelection", id, state.data.snapshot.nodes.find(node => node.id === id) ?? null);
      }
    });
    notify("onMount", container);
    if (current === state && state.data === data) notify("onSnapshot", data.snapshot);
    if (current === state && !state.close && opts?.useTopologyFeed === true && window.__topologyFeed !== bridge) attach(state);
    return true;
  }
  function setMode(mode) {
    return current && (mode === "3d" || mode === "plain") ?
      current.controller.setMode(mode) : current?.controller.mode() ?? "plain";
  }
  function registerPlugin(name, hooks) {
    if (typeof name !== "string" || !name.trim() || plugins.has(name) || !hooks ||
        typeof hooks !== "object" || Array.isArray(hooks)) return false;
    try {
      const entries = Reflect.ownKeys(hooks).map(key => [key, hooks[key]]);
      if (entries.some(([key, callback]) => !hookNames.has(key) || typeof callback !== "function")) return false;
      plugins.set(name, Object.freeze(Object.assign(Object.create(null), Object.fromEntries(entries))));
      return true;
    } catch { return false; }
  }
  const publicDefault = {"schema_version":1,"kind":"SwarmTopologySnapshot","source":"staged_demo","provenance_mode":"static_pin","observation_utc":null,"freshness":"unknown","nodes":[{"id":"swarm-core","label":"Swarm Coordinator Core","kind":"broker","status":"unknown","freshness":"unknown"},{"id":"swarm-relay","label":"Swarm Relay","kind":"broker","status":"unknown","freshness":"unknown"},{"id":"swarm-router","label":"Swarm Router","kind":"broker","status":"unknown","freshness":"unknown"},{"id":"swarm-scheduler","label":"Swarm Scheduler","kind":"broker","status":"unknown","freshness":"unknown"},{"id":"swarm-message-bus","label":"Swarm Message Bus","kind":"broker","status":"unknown","freshness":"unknown"},{"id":"swarm-ledger","label":"Swarm Ledger","kind":"broker","status":"unknown","freshness":"unknown"},{"id":"swarm-consensus","label":"Swarm Consensus","kind":"broker","status":"unknown","freshness":"unknown"},{"id":"swarm-worker-pod-alpha","label":"Swarm Worker Pod Alpha","kind":"worker","status":"unknown","freshness":"unknown"},{"id":"swarm-worker-pod-beta","label":"Swarm Worker Pod Beta","kind":"worker","status":"unknown","freshness":"unknown"},{"id":"swarm-worker-pod-gamma","label":"Swarm Worker Pod Gamma","kind":"worker","status":"unknown","freshness":"unknown"},{"id":"swarm-skills","label":"Swarm Skills","kind":"worker","status":"unknown","freshness":"unknown"},{"id":"swarm-plugins","label":"Swarm Plugins","kind":"worker","status":"unknown","freshness":"unknown"},{"id":"swarm-memory","label":"Swarm Memory","kind":"worker","status":"unknown","freshness":"unknown"},{"id":"swarm-sandbox","label":"Swarm Sandbox","kind":"worker","status":"unknown","freshness":"unknown"},{"id":"swarm-vector-index","label":"Swarm Vector Index","kind":"worker","status":"unknown","freshness":"unknown"},{"id":"swarm-channel-router","label":"Swarm Channel Router","kind":"ingress","status":"unknown","freshness":"unknown"},{"id":"swarm-channel-durable-object","label":"Swarm Channel Durable Object","kind":"ingress","status":"unknown","freshness":"unknown"},{"id":"swarm-message-ingress","label":"Swarm Message Ingress","kind":"ingress","status":"unknown","freshness":"unknown"},{"id":"swarm-channel-registry","label":"Swarm Channel Registry","kind":"ingress","status":"unknown","freshness":"unknown"},{"id":"swarm-stream-publisher","label":"Swarm Stream Publisher","kind":"ingress","status":"unknown","freshness":"unknown"},{"id":"swarm-delivery-queue","label":"Swarm Delivery Queue","kind":"ingress","status":"unknown","freshness":"unknown"},{"id":"swarm-gateway","label":"Swarm Gateway","kind":"gate","status":"unknown","freshness":"unknown"},{"id":"swarm-allowlist","label":"Swarm Allowlist","kind":"gate","status":"unknown","freshness":"unknown"},{"id":"swarm-rate-limiter","label":"Swarm Rate Limiter","kind":"gate","status":"unknown","freshness":"unknown"},{"id":"swarm-egress-guard","label":"Swarm Egress Guard","kind":"gate","status":"unknown","freshness":"unknown"},{"id":"swarm-collector","label":"Swarm Collector","kind":"gate","status":"unknown","freshness":"unknown"},{"id":"swarm-audit","label":"Swarm Audit","kind":"gate","status":"unknown","freshness":"unknown"},{"id":"swarm-health","label":"Swarm Health","kind":"gate","status":"unknown","freshness":"unknown"}],"edges":[{"source":"swarm-core","target":"swarm-relay","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-core","target":"swarm-router","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-core","target":"swarm-scheduler","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-core","target":"swarm-message-bus","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-core","target":"swarm-ledger","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-core","target":"swarm-consensus","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-scheduler","target":"swarm-worker-pod-alpha","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-router","target":"swarm-worker-pod-beta","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-scheduler","target":"swarm-worker-pod-gamma","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-relay","target":"swarm-skills","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-scheduler","target":"swarm-plugins","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-router","target":"swarm-memory","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-scheduler","target":"swarm-sandbox","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-relay","target":"swarm-vector-index","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-router","target":"swarm-channel-router","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-ledger","target":"swarm-channel-durable-object","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-message-bus","target":"swarm-message-ingress","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-consensus","target":"swarm-channel-registry","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-router","target":"swarm-stream-publisher","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-ledger","target":"swarm-delivery-queue","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-channel-router","target":"swarm-gateway","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-gateway","target":"swarm-allowlist","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-gateway","target":"swarm-rate-limiter","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-channel-registry","target":"swarm-egress-guard","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-stream-publisher","target":"swarm-collector","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-ledger","target":"swarm-audit","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"},{"source":"swarm-consensus","target":"swarm-health","edge_kind":"data","declared":true,"observed":false,"status":"unknown","freshness":"unknown"}],"events":[]};
  const bridge = Object.freeze({
    kind:"topology-feed-adapter",
    get source() { return current && isLive(current) ? "live_api" : "staged_demo"; },
    getSnapshot: () => current?.data.snapshot ?? null,
    subscribe(receive) {
      if (typeof receive !== "function") return () => {};
      const listener = value => receive(value);
      subscribers.add(listener);
      return () => { subscribers.delete(listener); };
    },
    push: value => value?.kind === schema.empty.kind ? setState(value) :
      value?.contract === "home.fleet-report/v1" ? setState(fromHomerReport(value)) :
      value?.subsystem || value?.telemetry ? Boolean(current && isLive(current) && current.controller.pushTelemetryEvent(value)) :
      pushEvent(value),
    pushEvent,
    triggerAttack: mode => current?.controller.triggerAttack(mode) ?? false,
    setDemoMode: on => current?.controller.setDemoMode(on),
    status: () => current?.controller.telemetryStatus() ?? {},
    profiles: () => ["the-swarm"]
  });
  if (!window.__topologyFeed) window.__topologyFeed = bridge;
  window.SwarmTopology = Object.freeze({VERSION:"1.0.0", mount, setState, pushEvent, connectFeed, setMode,
    registerPlugin, destroy, fromHomerReport});
  for (const element of shell) element.remove();
  mount(document.body);
})();
