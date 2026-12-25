import { ProjectFile } from "../types";
import { sanitizeProjectFiles } from "./codeSanitizer";
import {
  extractMockSeedData,
  computeMockStoreSignature,
  normalizePreviewMockApiMap,
  MockSeedData,
  PreviewMockApiMap,
} from "./mockSeedExtractor";

export interface ApiEndpointInfo {
  method: string;
  path: string;
  file: string;
  handler: string;
  framework: string;
}

export interface PreviewBuildResult {
  html: string;
  mode: "frontend" | "backend" | "empty";
  entryFile?: string;
  endpoints: ApiEndpointInfo[];
  frameworkLabel: string;
  mockSeedData?: MockSeedData;
  previewMockApi?: PreviewMockApiMap;
}

export interface BuildPreviewOptions {
  files: ProjectFile[];
  sourceFiles?: ProjectFile[];
  mockSeedData?: MockSeedData;
  previewMockApi?: PreviewMockApiMap;
  targetLang?: string;
  targetFrontend?: string;
  targetBackend?: string;
  terminalOutput?: string;
  startCmd?: string;
}

function escapeHtml(str: string): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeForInlineScriptJson(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/<\/script/gi, "<\\/script")
    .replace(/<!--/g, "<\\!--")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function escapeForStyleTag(css: string): string {
  return css.replace(/<\/style/gi, "<\\/style");
}

function normalizePath(p: string): string {
  return (p || "").replace(/\\/g, "/").replace(/^\.?\//, "").trim();
}

const RUNTIME_ERROR_BRIDGE_SCRIPT = `<script>
(function() {
  var IGNORED_PATTERNS = [
    'cdn.tailwindcss.com should not be used in production',
    'You are using the in-browser Babel transformer',
    'Download the React DevTools'
  ];
  function shouldIgnore(msg) {
    if (!msg) return true;
    var s = String(msg);
    for (var i = 0; i < IGNORED_PATTERNS.length; i++) {
      if (s.indexOf(IGNORED_PATTERNS[i]) !== -1) return true;
    }
    return false;
  }
  function reportError(payload) {
    try {
      if (shouldIgnore(payload.message)) return;
      window.parent.postMessage({
        type: 'PREVIEW_RUNTIME_ERROR',
        message: String(payload.message || 'Unknown runtime error'),
        source: payload.source ? String(payload.source) : '',
        line: typeof payload.line === 'number' ? payload.line : null,
        column: typeof payload.column === 'number' ? payload.column : null,
        stack: payload.stack ? String(payload.stack) : ''
      }, '*');
    } catch (_) {}
  }
  window.onerror = function(message, source, lineno, colno, error) {
    reportError({
      message: (error && error.message) ? error.message : String(message),
      source: source || '',
      line: lineno,
      column: colno,
      stack: (error && error.stack) ? error.stack : ''
    });
    return false;
  };
  window.addEventListener('unhandledrejection', function(event) {
    var reason = event && event.reason;
    var msg = reason && reason.message ? reason.message : String(reason || 'Unhandled Promise Rejection');
    // Ignore benign failed fetch warnings against relative /api routes in static preview
    reportError({
      message: msg,
      stack: reason && reason.stack ? reason.stack : ''
    });
  });
  var origConsoleError = console.error;
  console.error = function() {
    if (origConsoleError) origConsoleError.apply(console, arguments);
    var parts = [];
    for (var i = 0; i < arguments.length; i++) {
      var a = arguments[i];
      parts.push(a instanceof Error ? (a.message || String(a)) : (typeof a === 'object' ? (function(){ try { return JSON.stringify(a); } catch(_) { return String(a); } })() : String(a)));
    }
    var joined = parts.join(' ');
    if (joined && !shouldIgnore(joined)) {
      reportError({ message: joined });
    }
  };
  window.__reportPreviewError = reportError;
})();
</script>`;

function buildMockApiInterceptorScript(
  mockSeedData?: MockSeedData,
  previewMockApi?: PreviewMockApiMap
): string {
  const safeSeed: MockSeedData = mockSeedData || {
    collections: {},
    overview: {
      status: "connected",
      online: true,
      node: "Sandbox Preview",
      activeSessions: 1,
      totalRecords: 0,
      timestamp: new Date().toISOString(),
    },
    sourceSummary: [],
    signature: "",
  };
  const safeRoutes = normalizePreviewMockApiMap(previewMockApi || {});
  const signature = computeMockStoreSignature(safeSeed, safeRoutes);
  const serializedSeed = escapeForInlineScriptJson(safeSeed);
  const serializedRoutes = escapeForInlineScriptJson(safeRoutes);
  const serializedSignature = escapeForInlineScriptJson(signature);

  return `<script>
(function() {
  if (typeof window === 'undefined' || window.__mockApiInterceptorInstalled) {
    return;
  }
  window.__mockApiInterceptorInstalled = true;

  // Deterministic helper for normalizing list responses in Live Preview
  window.__toSafeArray = function(data) {
    if (Array.isArray(data)) return data;
    if (data && typeof data === 'object') {
      if (Array.isArray(data.content)) return data.content;
      if (Array.isArray(data.data)) return data.data;
      if (Array.isArray(data.items)) return data.items;
      if (Array.isArray(data.results)) return data.results;
      if (Array.isArray(data.records)) return data.records;
      if (Array.isArray(data.list)) return data.list;
      if (Array.isArray(data.rows)) return data.rows;
    }
    return [];
  };

  var STORAGE_KEY = '__preview_mock_api_store_v4__';
  var LEGACY_KEYS = ['__preview_mock_api_store_v1__', '__preview_mock_api_store_v2__', '__preview_mock_api_store_v3__'];
  var INITIAL_SEED = ${serializedSeed};
  var INITIAL_ROUTES = ${serializedRoutes};
  var SEED_SIGNATURE = ${serializedSignature};
  var originalFetch = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;
  var requestCounter = 0;
  var bootTimestamp = Date.now();

  function cloneValue(val) {
    if (val === undefined) return undefined;
    try {
      return JSON.parse(JSON.stringify(val));
    } catch (_) {
      return val;
    }
  }

  function singularize(name) {
    var s = String(name || '').toLowerCase();
    if (s.endsWith('ies') && s.length > 3) return s.slice(0, -3) + 'y';
    if (s.endsWith('es') && /(?:ss|sh|ch|x|z)es$/.test(s)) return s.slice(0, -2);
    if (s.endsWith('s') && !s.endsWith('ss') && s.length > 1) return s.slice(0, -1);
    return s;
  }

  function capitalize(s) {
    var str = String(s || '');
    return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
  }

  function normalizeRoutePath(p) {
    var clean = String(p || '').split('#')[0].split('?')[0].trim();
    if (!clean) return '/api';
    if (!clean.startsWith('/')) clean = '/' + clean;
    clean = clean.replace(/\\/+$/, '');
    return clean || '/api';
  }

  function splitRouteKey(key) {
    var m = String(key || '').match(/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\\s+(.+)$/i);
    if (m) {
      return { method: m[1].toUpperCase(), path: normalizeRoutePath(m[2]) };
    }
    return { method: 'GET', path: normalizeRoutePath(key) };
  }

  function ensureRecordId(raw, fallbackId) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return raw;
    }
    var rec = cloneValue(raw);
    if (rec.id === undefined || rec.id === null || rec.id === '') {
      rec.id = fallbackId;
    }
    return rec;
  }

  function dedupeArray(arr) {
    if (!Array.isArray(arr)) return [];
    var seen = {};
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var item = arr[i];
      var key;
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        if (item.id !== undefined && item.id !== null && item.id !== '') {
          key = 'id:' + String(item.id);
        } else {
          try { key = 'json:' + JSON.stringify(item); } catch (_) { key = 'idx:' + i; }
        }
      } else {
        try { key = 'val:' + JSON.stringify(item); } catch (_) { key = 'idx:' + i; }
      }
      if (!seen[key]) {
        seen[key] = true;
        out.push(item);
      }
    }
    return out;
  }

  function clearAllMockStorageKeys() {
    try {
      LEGACY_KEYS.forEach(function(k) { window.localStorage.removeItem(k); });
      for (var i = window.localStorage.length - 1; i >= 0; i--) {
        var k = window.localStorage.key(i);
        if (k && k.indexOf('__preview_mock_api_') === 0) {
          window.localStorage.removeItem(k);
        }
      }
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
  }

  function createInitialState() {
    var routes = {};
    if (INITIAL_ROUTES && typeof INITIAL_ROUTES === 'object') {
      Object.keys(INITIAL_ROUTES).forEach(function(k) {
        var val = cloneValue(INITIAL_ROUTES[k]);
        routes[k] = Array.isArray(val) ? dedupeArray(val) : val;
      });
    }
    var collections = {};
    var sourceCols = (INITIAL_SEED && INITIAL_SEED.collections && typeof INITIAL_SEED.collections === 'object')
      ? INITIAL_SEED.collections
      : {};
    Object.keys(sourceCols).forEach(function(key) {
      var arr = Array.isArray(sourceCols[key]) ? sourceCols[key] : [];
      collections[key] = dedupeArray(arr.map(function(item, idx) {
        return ensureRecordId(item, idx + 1);
      }));
    });
    return {
      __signature: SEED_SIGNATURE,
      routes: routes,
      collections: collections,
      dynamicCollections: {}
    };
  }

  function loadState() {
    var shouldWriteFresh = false;
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (
          parsed &&
          typeof parsed === 'object' &&
          parsed.__signature === SEED_SIGNATURE &&
          parsed.routes &&
          typeof parsed.routes === 'object' &&
          parsed.collections &&
          typeof parsed.collections === 'object'
        ) {
          // Existing matching store found: DO NOT re-seed or append; only deduplicate defensively
          Object.keys(parsed.routes).forEach(function(rk) {
            if (Array.isArray(parsed.routes[rk])) {
              parsed.routes[rk] = dedupeArray(parsed.routes[rk]);
            }
          });
          Object.keys(parsed.collections).forEach(function(ck) {
            if (Array.isArray(parsed.collections[ck])) {
              parsed.collections[ck] = dedupeArray(parsed.collections[ck]);
            }
          });
          if (!parsed.dynamicCollections || typeof parsed.dynamicCollections !== 'object') {
            parsed.dynamicCollections = {};
          }
          return { state: parsed, isFresh: false };
        }
        // Signature mismatch (new project / conversion): clear stale keys before re-seeding
        clearAllMockStorageKeys();
        shouldWriteFresh = true;
      } else {
        // Key does not exist yet: clean any legacy keys and seed once
        clearAllMockStorageKeys();
        shouldWriteFresh = true;
      }
    } catch (_) {
      shouldWriteFresh = true;
    }
    return { state: createInitialState(), isFresh: shouldWriteFresh };
  }

  var loaded = loadState();
  var state = loaded.state;

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  // Only write initial seed when key did not exist or project signature changed
  if (loaded.isFresh) {
    saveState();
  }

  function resetMockStore() {
    clearAllMockStorageKeys();
    state = createInitialState();
    requestCounter = 0;
    saveState();
    return cloneValue(state);
  }

  window.__resetPreviewMockApi = resetMockStore;

  window.addEventListener('message', function(event) {
    if (event && event.data && event.data.type === 'PREVIEW_RESET_MOCK_DATA') {
      resetMockStore();
      try {
        window.parent.postMessage({ type: 'PREVIEW_MOCK_DATA_RESET_DONE' }, '*');
      } catch (_) {}
    }
  });

  function resolveCollectionKey(storeObj, rawName) {
    var lower = String(rawName || '').toLowerCase();
    var targetSing = singularize(lower);
    var keys = Object.keys(storeObj);
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].toLowerCase() === lower) return keys[i];
    }
    for (var j = 0; j < keys.length; j++) {
      if (singularize(keys[j]) === targetSing) return keys[j];
    }
    return null;
  }

  function matchPattern(patternPath, actualPath) {
    var patSegs = normalizeRoutePath(patternPath).split('/').filter(Boolean);
    var actSegs = normalizeRoutePath(actualPath).split('/').filter(Boolean);
    if (patSegs.length !== actSegs.length) return null;
    var params = {};
    for (var i = 0; i < patSegs.length; i++) {
      var p = patSegs[i];
      var a = actSegs[i];
      var colonMatch = p.match(/^:([a-zA-Z0-9_]+)$/);
      var braceMatch = p.match(/^\\{([a-zA-Z0-9_]+)\\}$/);
      if (colonMatch) {
        params[colonMatch[1]] = a;
      } else if (braceMatch) {
        params[braceMatch[1]] = a;
      } else if (p.toLowerCase() !== a.toLowerCase()) {
        return null;
      }
    }
    return params;
  }

  function findRouteEntry(methodUpper, pathname) {
    var normPath = normalizeRoutePath(pathname);
    var keys = Object.keys(state.routes);
    // 1. Exact method + exact path match
    for (var i = 0; i < keys.length; i++) {
      var parsed = splitRouteKey(keys[i]);
      if (parsed.method === methodUpper && parsed.path.toLowerCase() === normPath.toLowerCase()) {
        return { key: keys[i], method: parsed.method, path: parsed.path, params: {} };
      }
    }
    // 2. Exact method + parameterized path match (:id / {id})
    for (var j = 0; j < keys.length; j++) {
      var parsedParam = splitRouteKey(keys[j]);
      if (parsedParam.method === methodUpper && /[:{]/.test(parsedParam.path)) {
        var matched = matchPattern(parsedParam.path, normPath);
        if (matched) {
          return { key: keys[j], method: parsedParam.method, path: parsedParam.path, params: matched };
        }
      }
    }
    return null;
  }

  function findGetRouteForCollection(pathname) {
    var exact = findRouteEntry('GET', pathname);
    if (exact && Array.isArray(state.routes[exact.key])) {
      return { entry: exact, itemId: null };
    }
    var segs = normalizeRoutePath(pathname).split('/').filter(Boolean);
    if (segs.length >= 2) {
      var parentPath = '/' + segs.slice(0, -1).join('/');
      var candidateId = segs[segs.length - 1];
      var parentEntry = findRouteEntry('GET', parentPath);
      if (parentEntry && Array.isArray(state.routes[parentEntry.key])) {
        return { entry: parentEntry, itemId: candidateId };
      }
    }
    return null;
  }

  function buildDynamicOverviewPayload() {
    var uptime = Math.max(1, Math.floor((Date.now() - bootTimestamp) / 1000));
    var payload = {
      status: 'connected',
      online: true,
      node: 'Sandbox Preview',
      activeSessions: 1,
      totalRequests: requestCounter,
      uptimeSeconds: uptime,
      timestamp: new Date().toISOString()
    };
    var totalRecords = 0;

    // Reflect live counts from project-extracted SQL/Java collections
    Object.keys(state.collections).forEach(function(key) {
      var arr = Array.isArray(state.collections[key]) ? state.collections[key] : [];
      var count = arr.length;
      var sing = singularize(key);
      totalRecords += count;
      payload[key] = count;
      payload['total' + capitalize(key)] = count;
      payload[sing + 'Count'] = count;
      payload['total' + capitalize(sing) + 'Count'] = count;
    });

    // Reflect live counts from Gemini-generated previewMockApi array routes
    Object.keys(state.routes).forEach(function(routeKey) {
      var parsed = splitRouteKey(routeKey);
      if (parsed.method !== 'GET') return;
      var val = state.routes[routeKey];
      if (!Array.isArray(val)) return;
      var segs = parsed.path.split('/').filter(Boolean);
      var lastSeg = segs[segs.length - 1];
      if (!lastSeg || lastSeg.toLowerCase() === 'api') return;
      if (payload[lastSeg] === undefined) {
        var count = val.length;
        var sing = singularize(lastSeg);
        totalRecords += count;
        payload[lastSeg] = count;
        payload['total' + capitalize(lastSeg)] = count;
        payload[sing + 'Count'] = count;
        payload['total' + capitalize(sing) + 'Count'] = count;
      }
    });

    payload.totalRecords = totalRecords;
    return payload;
  }

  function isSingleItemOrObjectRoute(pathname) {
    var lower = normalizeRoutePath(pathname).toLowerCase();
    if (
      lower === '/api' ||
      lower === '/api/status' ||
      lower === '/api/health' ||
      lower === '/api/overview' ||
      lower === '/api/dashboard'
    ) {
      return true;
    }
    var segs = lower.split('/').filter(Boolean);
    var last = segs[segs.length - 1] || '';
    // Ends in numeric ID or UUID -> single-item route
    if (/^\\d+$/.test(last) || /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(last)) {
      return true;
    }
    return false;
  }

  function extractApiPath(rawUrl) {
    if (!rawUrl) return null;
    var str = String(rawUrl).trim();
    if (!str) return null;

    if (/^\\/api(\\/|\\?|$)/i.test(str)) {
      return str.split('#')[0];
    }
    if (/^api(\\/|\\?|$)/i.test(str)) {
      return '/' + str.split('#')[0];
    }
    var localMatch = str.match(/^https?:\\/\\/(?:localhost|127\\.0\\.0\\.1|0\\.0\\.0\\.0)(?::\\d+)?(\\/api(?:\\/|\\?|$)[^#]*)/i);
    if (localMatch) {
      return localMatch[1];
    }
    return null;
  }

  function parseRequestBody(body) {
    if (!body) return {};
    if (typeof body === 'string') {
      try { return JSON.parse(body); } catch (_) { return {}; }
    }
    if (typeof FormData === 'function' && body instanceof FormData) {
      var obj = {};
      body.forEach(function(v, k) { obj[k] = v; });
      return obj;
    }
    if (typeof URLSearchParams === 'function' && body instanceof URLSearchParams) {
      var paramsObj = {};
      body.forEach(function(v, k) { paramsObj[k] = v; });
      return paramsObj;
    }
    if (typeof body === 'object') {
      return cloneValue(body);
    }
    return {};
  }

  function nextId(items) {
    var maxId = 0;
    for (var i = 0; i < items.length; i++) {
      var num = Number(items[i] && items[i].id);
      if (!isNaN(num) && isFinite(num) && num > maxId) {
        maxId = num;
      }
    }
    return maxId > 0 ? maxId + 1 : Date.now();
  }

  function matchesId(item, targetId) {
    if (!item || typeof item !== 'object') return false;
    var candidates = [item.id, item._id, item.uuid, item.key, item.code];
    for (var i = 0; i < candidates.length; i++) {
      if (candidates[i] !== undefined && candidates[i] !== null && String(candidates[i]) === String(targetId)) {
        return true;
      }
    }
    return false;
  }

  function normalizeCollection(pathname) {
    var clean = pathname.replace(/^\\/api\\/?/i, '').replace(/\\/+$/, '');
    if (!clean) return { collection: '', id: null };
    var parts = clean.split('/').filter(Boolean);
    if (parts.length >= 2 && /^v\\d+$/i.test(parts[0])) {
      parts.shift();
    }
    return {
      collection: parts[0] || '',
      id: parts.length >= 2 ? parts[1] : null
    };
  }

  function handleCrudOnArray(list, methodUpper, itemId, rawBody) {
    if (methodUpper === 'GET' && itemId === null) {
      return { status: 200, payload: cloneValue(list), mutated: false, list: list };
    }
    if (methodUpper === 'GET' && itemId !== null) {
      for (var i = 0; i < list.length; i++) {
        if (matchesId(list[i], itemId)) {
          return { status: 200, payload: cloneValue(list[i]), mutated: false, list: list };
        }
      }
      return { status: 200, payload: {}, mutated: false, list: list };
    }
    if (methodUpper === 'POST') {
      var createBody = parseRequestBody(rawBody);
      var assignedId = (createBody.id !== undefined && createBody.id !== null && createBody.id !== '')
        ? createBody.id
        : nextId(list);
      var created = Object.assign({}, createBody, { id: assignedId });
      list.push(created);
      return { status: 201, payload: cloneValue(created), mutated: true, list: list };
    }
    if (methodUpper === 'PUT' || methodUpper === 'PATCH') {
      var updateBody = parseRequestBody(rawBody);
      if (itemId !== null) {
        for (var j = 0; j < list.length; j++) {
          if (matchesId(list[j], itemId)) {
            list[j] = Object.assign({}, list[j], updateBody, { id: list[j].id !== undefined ? list[j].id : itemId });
            return { status: 200, payload: cloneValue(list[j]), mutated: true, list: list };
          }
        }
        var parsedId = isNaN(Number(itemId)) ? itemId : Number(itemId);
        var inserted = Object.assign({}, updateBody, { id: parsedId });
        list.push(inserted);
        return { status: 200, payload: cloneValue(inserted), mutated: true, list: list };
      }
      var fallbackRecord = Object.assign({ id: updateBody.id !== undefined ? updateBody.id : Date.now() }, updateBody);
      list.push(fallbackRecord);
      return { status: 200, payload: cloneValue(fallbackRecord), mutated: true, list: list };
    }
    if (methodUpper === 'DELETE') {
      if (itemId !== null) {
        var nextList = list.filter(function(item) { return !matchesId(item, itemId); });
        return { status: 200, payload: { deleted: true, id: itemId }, mutated: nextList.length !== list.length, list: nextList };
      }
      return { status: 200, payload: { deleted: true }, mutated: false, list: list };
    }
    return { status: 200, payload: {}, mutated: false, list: list };
  }

  function handleMockApiRequest(methodUpper, apiPathWithQuery, rawBody) {
    requestCounter += 1;
    var pathname = normalizeRoutePath(apiPathWithQuery);
    var lowerPath = pathname.toLowerCase();

    // ------------------------------------------------------------------
    // 1. Dynamic per-project previewMockApi routes (highest priority!)
    // ------------------------------------------------------------------
    var exactRoute = findRouteEntry(methodUpper, pathname);
    if (exactRoute) {
      var routeVal = state.routes[exactRoute.key];
      if (methodUpper === 'GET') {
        return { status: 200, payload: cloneValue(routeVal) };
      }
      if (methodUpper === 'POST') {
        var postBody = parseRequestBody(rawBody);
        var postSibling = findGetRouteForCollection(pathname);
        if (postSibling && Array.isArray(state.routes[postSibling.entry.key])) {
          var postRes = handleCrudOnArray(state.routes[postSibling.entry.key], 'POST', null, postBody);
          if (postRes.mutated) {
            state.routes[postSibling.entry.key] = postRes.list;
            saveState();
          }
          return { status: 201, payload: postRes.payload };
        }
        if (Array.isArray(routeVal)) {
          var arrPostRes = handleCrudOnArray(routeVal, 'POST', null, postBody);
          if (arrPostRes.mutated) {
            state.routes[exactRoute.key] = arrPostRes.list;
            saveState();
          }
          return { status: 201, payload: arrPostRes.payload };
        }
        var mergedPost = Object.assign(
          {},
          routeVal && typeof routeVal === 'object' ? routeVal : {},
          postBody,
          { id: postBody.id !== undefined ? postBody.id : Date.now() }
        );
        state.routes[exactRoute.key] = mergedPost;
        saveState();
        return { status: 201, payload: cloneValue(mergedPost) };
      }
      if (methodUpper === 'PUT' || methodUpper === 'PATCH') {
        var putBody = parseRequestBody(rawBody);
        var putSibling = findGetRouteForCollection(pathname);
        if (putSibling && Array.isArray(state.routes[putSibling.entry.key])) {
          var targetPutId = putSibling.itemId || (exactRoute.params && (exactRoute.params.id || exactRoute.params[Object.keys(exactRoute.params)[0]])) || null;
          var putRes = handleCrudOnArray(state.routes[putSibling.entry.key], methodUpper, targetPutId, putBody);
          if (putRes.mutated) {
            state.routes[putSibling.entry.key] = putRes.list;
            saveState();
          }
          return { status: 200, payload: putRes.payload };
        }
        var mergedPut = Object.assign(
          {},
          routeVal && typeof routeVal === 'object' && !Array.isArray(routeVal) ? routeVal : {},
          putBody
        );
        state.routes[exactRoute.key] = mergedPut;
        saveState();
        return { status: 200, payload: cloneValue(mergedPut) };
      }
      if (methodUpper === 'DELETE') {
        var delSibling = findGetRouteForCollection(pathname);
        if (delSibling && Array.isArray(state.routes[delSibling.entry.key])) {
          var targetDelId = delSibling.itemId || (exactRoute.params && (exactRoute.params.id || exactRoute.params[Object.keys(exactRoute.params)[0]])) || null;
          var delRes = handleCrudOnArray(state.routes[delSibling.entry.key], 'DELETE', targetDelId, null);
          if (delRes.mutated) {
            state.routes[delSibling.entry.key] = delRes.list;
            saveState();
          }
          return { status: 200, payload: delRes.payload };
        }
        return { status: 200, payload: cloneValue(routeVal || { deleted: true }) };
      }
    }

    // Sibling GET route in previewMockApi (e.g. POST /api/books or GET/PUT/DELETE /api/books/1 when only GET /api/books is mapped)
    var sibling = findGetRouteForCollection(pathname);
    if (sibling && Array.isArray(state.routes[sibling.entry.key])) {
      var sibRes = handleCrudOnArray(state.routes[sibling.entry.key], methodUpper, sibling.itemId, rawBody);
      if (sibRes.mutated) {
        state.routes[sibling.entry.key] = sibRes.list;
        saveState();
      }
      return { status: sibRes.status, payload: sibRes.payload };
    }

    // PUT/PATCH/GET on an exact GET object route (e.g. PUT /api/settings when GET /api/settings is an object)
    if (methodUpper === 'PUT' || methodUpper === 'PATCH' || methodUpper === 'POST') {
      var getObjEntry = findRouteEntry('GET', pathname);
      if (getObjEntry && state.routes[getObjEntry.key] && typeof state.routes[getObjEntry.key] === 'object' && !Array.isArray(state.routes[getObjEntry.key])) {
        var bodyObj = parseRequestBody(rawBody);
        var updatedObj = Object.assign({}, state.routes[getObjEntry.key], bodyObj);
        if (methodUpper === 'POST' && updatedObj.id === undefined) {
          updatedObj.id = Date.now();
        }
        state.routes[getObjEntry.key] = updatedObj;
        saveState();
        return { status: methodUpper === 'POST' ? 201 : 200, payload: cloneValue(updatedObj) };
      }
    }

    // ------------------------------------------------------------------
    // 2. Project-extracted SQL/Java collections (zero hardcoded entities)
    // ------------------------------------------------------------------
    var parsedRoute = normalizeCollection(pathname);
    if (parsedRoute.collection) {
      var matchedColKey = resolveCollectionKey(state.collections, parsedRoute.collection);
      if (matchedColKey && Array.isArray(state.collections[matchedColKey])) {
        var colRes = handleCrudOnArray(state.collections[matchedColKey], methodUpper, parsedRoute.id, rawBody);
        if (colRes.mutated) {
          state.collections[matchedColKey] = colRes.list;
          saveState();
        }
        return { status: colRes.status, payload: colRes.payload };
      }
    }

    // ------------------------------------------------------------------
    // 3. Generic Status / Health / Overview endpoints (only if not mapped)
    // ------------------------------------------------------------------
    if (
      methodUpper === 'GET' &&
      (lowerPath === '/api/status' ||
        lowerPath === '/api/health' ||
        lowerPath === '/api' ||
        lowerPath === '/api/overview' ||
        lowerPath === '/api/summary' ||
        lowerPath === '/api/dashboard' ||
        lowerPath === '/api/stats' ||
        lowerPath === '/api/metrics')
    ) {
      return { status: 200, payload: buildDynamicOverviewPayload() };
    }

    // ------------------------------------------------------------------
    // 4. Safe unmapped /api/* fallbacks (never return 404)
    // ------------------------------------------------------------------
    var dynStore = state.dynamicCollections || (state.dynamicCollections = {});
    if (methodUpper === 'GET') {
      // Check if the frontend previously created records at this unmapped route
      if (Array.isArray(dynStore[lowerPath])) {
        return { status: 200, payload: cloneValue(dynStore[lowerPath]) };
      }
      var getSegs = pathname.split('/').filter(Boolean);
      if (getSegs.length >= 2) {
        var parentDynPath = ('/' + getSegs.slice(0, -1).join('/')).toLowerCase();
        var dynId = getSegs[getSegs.length - 1];
        if (Array.isArray(dynStore[parentDynPath])) {
          var dynItemRes = handleCrudOnArray(dynStore[parentDynPath], 'GET', dynId, null);
          return { status: 200, payload: dynItemRes.payload };
        }
      }
      return { status: 200, payload: isSingleItemOrObjectRoute(pathname) ? {} : [] };
    }

    if (methodUpper === 'POST') {
      var fallbackPostBody = parseRequestBody(rawBody);
      var createdFallback = Object.assign({ id: fallbackPostBody.id !== undefined ? fallbackPostBody.id : Date.now() }, fallbackPostBody);
      if (!Array.isArray(dynStore[lowerPath])) {
        dynStore[lowerPath] = [];
      }
      dynStore[lowerPath].push(createdFallback);
      saveState();
      return { status: 201, payload: cloneValue(createdFallback) };
    }

    if (methodUpper === 'PUT' || methodUpper === 'PATCH') {
      var fallbackPutBody = parseRequestBody(rawBody);
      var putSegs = pathname.split('/').filter(Boolean);
      if (putSegs.length >= 2) {
        var parentPutPath = ('/' + putSegs.slice(0, -1).join('/')).toLowerCase();
        var putId = putSegs[putSegs.length - 1];
        if (Array.isArray(dynStore[parentPutPath])) {
          var dynPutRes = handleCrudOnArray(dynStore[parentPutPath], methodUpper, putId, fallbackPutBody);
          dynStore[parentPutPath] = dynPutRes.list;
          saveState();
          return { status: 200, payload: dynPutRes.payload };
        }
        return {
          status: 200,
          payload: Object.assign({ id: fallbackPutBody.id !== undefined ? fallbackPutBody.id : (isNaN(Number(putId)) ? putId : Number(putId)) }, fallbackPutBody)
        };
      }
      return {
        status: 200,
        payload: Object.assign({ id: fallbackPutBody.id !== undefined ? fallbackPutBody.id : Date.now() }, fallbackPutBody)
      };
    }

    if (methodUpper === 'DELETE') {
      var delSegs = pathname.split('/').filter(Boolean);
      if (delSegs.length >= 2) {
        var parentDelPath = ('/' + delSegs.slice(0, -1).join('/')).toLowerCase();
        var delId = delSegs[delSegs.length - 1];
        if (Array.isArray(dynStore[parentDelPath])) {
          dynStore[parentDelPath] = dynStore[parentDelPath].filter(function(item) { return !matchesId(item, delId); });
          saveState();
        }
        return { status: 200, payload: { deleted: true, id: delId } };
      }
      return { status: 200, payload: { deleted: true } };
    }

    return { status: 200, payload: {} };
  }

  function jsonResponse(payload, status) {
    var code = typeof status === 'number' ? status : 200;
    var body = JSON.stringify(payload);
    if (typeof Response === 'function') {
      return new Response(body, {
        status: code,
        statusText: code === 201 ? 'Created' : code === 404 ? 'Not Found' : 'OK',
        headers: {
          'Content-Type': 'application/json',
          'X-Mock-API': 'In-Browser Sandbox'
        }
      });
    }
    return {
      ok: code >= 200 && code < 300,
      status: code,
      headers: { get: function(k) { return String(k).toLowerCase() === 'content-type' ? 'application/json' : null; } },
      json: function() { return Promise.resolve(cloneValue(payload)); },
      text: function() { return Promise.resolve(body); }
    };
  }

  // Intercept window.fetch
  if (originalFetch) {
    window.fetch = function(input, init) {
      var rawUrl = typeof input === 'string'
        ? input
        : (input && typeof input.url === 'string' ? input.url : '');
      var apiPathWithQuery = extractApiPath(rawUrl);

      if (!apiPathWithQuery) {
        return originalFetch(input, init);
      }

      var method = (
        (init && init.method) ||
        (input && typeof input === 'object' && input.method) ||
        'GET'
      ).toUpperCase();

      var res = handleMockApiRequest(method, apiPathWithQuery, init && init.body);
      return Promise.resolve(jsonResponse(res.payload, res.status));
    };
  }

  // Intercept XMLHttpRequest for legacy AJAX / Axios XHR calls
  if (typeof window.XMLHttpRequest === 'function') {
    var OrigXHR = window.XMLHttpRequest;
    var origOpen = OrigXHR.prototype.open;
    var origSetRequestHeader = OrigXHR.prototype.setRequestHeader;
    var origSend = OrigXHR.prototype.send;

    OrigXHR.prototype.open = function(method, url) {
      this.__mockMethod = String(method || 'GET').toUpperCase();
      this.__mockApiPath = extractApiPath(url);
      if (this.__mockApiPath) {
        try {
          Object.defineProperty(this, 'readyState', { value: 1, configurable: true });
        } catch (_) {}
        return;
      }
      return origOpen.apply(this, arguments);
    };

    if (typeof origSetRequestHeader === 'function') {
      OrigXHR.prototype.setRequestHeader = function() {
        if (this.__mockApiPath) {
          return;
        }
        return origSetRequestHeader.apply(this, arguments);
      };
    }

    OrigXHR.prototype.send = function(body) {
      var xhr = this;
      if (!xhr.__mockApiPath) {
        return origSend.apply(this, arguments);
      }
      var res = handleMockApiRequest(xhr.__mockMethod || 'GET', xhr.__mockApiPath, body);
      var jsonStr = JSON.stringify(res.payload);
      var statusText = res.status === 201 ? 'Created' : res.status === 404 ? 'Not Found' : 'OK';

      setTimeout(function() {
        try {
          Object.defineProperty(xhr, 'readyState', { value: 4, configurable: true });
          Object.defineProperty(xhr, 'status', { value: res.status, configurable: true });
          Object.defineProperty(xhr, 'statusText', { value: statusText, configurable: true });
          Object.defineProperty(xhr, 'responseText', { value: jsonStr, configurable: true });
          Object.defineProperty(xhr, 'response', {
            value: xhr.responseType === 'json' ? res.payload : jsonStr,
            configurable: true
          });
          xhr.getResponseHeader = function(name) {
            return String(name || '').toLowerCase() === 'content-type' ? 'application/json' : null;
          };
          xhr.getAllResponseHeaders = function() {
            return 'content-type: application/json\\r\\nx-mock-api: In-Browser Sandbox\\r\\n';
          };
        } catch (_) {}

        if (typeof xhr.dispatchEvent === 'function' && typeof Event === 'function') {
          try {
            xhr.dispatchEvent(new Event('readystatechange'));
            xhr.dispatchEvent(new Event('load'));
            xhr.dispatchEvent(new Event('loadend'));
            return;
          } catch (_) {}
        }
        var mkEvt = function(type) {
          return typeof Event === 'function' ? new Event(type) : { type: type, target: xhr };
        };
        if (typeof xhr.onreadystatechange === 'function') xhr.onreadystatechange(mkEvt('readystatechange'));
        if (typeof xhr.onload === 'function') xhr.onload(mkEvt('load'));
        if (typeof xhr.onloadend === 'function') xhr.onloadend(mkEvt('loadend'));
      }, 0);
    };
  }

  try {
    window.parent.postMessage({
      type: 'PREVIEW_MOCK_API_ACTIVE',
      routes: Object.keys(state.routes || {}),
      collections: Object.keys(state.collections || {}),
      signature: SEED_SIGNATURE
    }, '*');
  } catch (_) {}
})();
</script>`;
}

/**
 * Extract REST endpoints from generated backend source files across popular frameworks.
 */
export function extractApiEndpoints(files: ProjectFile[]): ApiEndpointInfo[] {
  const endpoints: ApiEndpointInfo[] = [];
  const seen = new Set<string>();

  const addEndpoint = (method: string, routePath: string, file: string, handler: string, framework: string) => {
    const cleanPath = ("/" + (routePath || "").replace(/^\/+/, "")).replace(/\/+/g, "/");
    const m = method.toUpperCase();
    const key = `${m}:${cleanPath}`;
    if (seen.has(key)) return;
    seen.add(key);
    endpoints.push({ method: m, path: cleanPath, file, handler: handler.trim(), framework });
  };

  for (const file of files) {
    const content = file.content || "";
    const lowerPath = file.path.toLowerCase();

    // 1. Java Spring Boot / Kotlin Spring
    if (lowerPath.endsWith(".java") || lowerPath.endsWith(".kt")) {
      const classReqMatch = content.match(/@RequestMapping\s*\(\s*(?:value\s*=\s*|path\s*=\s*)?(?:\{?\s*)?["']([^"']*)["']/);
      const basePath = classReqMatch ? classReqMatch[1].replace(/\/+$/, "") : "";

      const springRegex = /@(Get|Post|Put|Delete|Patch|Request)Mapping(?:\s*\(\s*(?:value\s*=\s*|path\s*=\s*)?(?:\{\s*)?(?:["']([^"']*)["']|([^"')}\s]*))(?:[^)]*)\))?\s*(?:@[A-Za-z0-9_]+(?:\([^)]*\))?\s*)*(?:public|private|protected|fun)?[^\n{;]*\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/g;
      let match: RegExpExecArray | null;
      while ((match = springRegex.exec(content)) !== null) {
        const annotationType = match[1].toUpperCase();
        // Skip class-level @RequestMapping already parsed as basePath
        const afterMatch = content.slice(Math.max(0, match.index - 20), match.index + match[0].length);
        if (annotationType === "REQUEST" && /\bclass\s+/.test(afterMatch)) continue;
        const subPath = (match[2] ?? match[3] ?? "").trim();
        const methodMatch = annotationType === "REQUEST" ? (match[0].match(/RequestMethod\.([A-Z]+)/)?.[1] || "GET") : annotationType;
        const combined = subPath ? `${basePath}/${subPath}` : (basePath || "/");
        const fullPath = combined.replace(/\/+/g, "/") || "/";
        addEndpoint(methodMatch, fullPath, file.path, match[4] || "handler", "Spring Boot");
      }
    }

    // 2. Python FastAPI / Flask
    if (lowerPath.endsWith(".py")) {
      // FastAPI / APIRouter
      const fastApiRegex = /@(?:app|router|[a-z_]+_router)\.(get|post|put|delete|patch|options|head)\s*\(\s*["']([^"']+)["'][^)]*\)\s*(?:async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)/g;
      let match: RegExpExecArray | null;
      while ((match = fastApiRegex.exec(content)) !== null) {
        addEndpoint(match[1], match[2], file.path, match[3], "FastAPI");
      }
      // Flask @app.route
      const flaskRegex = /@(?:app|bp|blueprint|[a-z_]+_bp)\.route\s*\(\s*["']([^"']+)["'](?:[^)]*methods\s*=\s*\[([^\]]+)\])?[^)]*\)\s*def\s+([A-Za-z_][A-Za-z0-9_]*)/g;
      while ((match = flaskRegex.exec(content)) !== null) {
        const methodsRaw = match[2] || "'GET'";
        const methods = methodsRaw.match(/[A-Z]+/gi) || ["GET"];
        for (const m of methods) {
          addEndpoint(m, match[1], file.path, match[3], "Flask");
        }
      }
    }

    // 3. Node.js / Express
    if (lowerPath.endsWith(".js") || lowerPath.endsWith(".ts") || lowerPath.endsWith(".mjs") || lowerPath.endsWith(".cjs")) {
      const expressRegex = /\b(?:app|router|server)\.(get|post|put|delete|patch)\s*\(\s*["'`]([^"'`]+)["'`]/g;
      let match: RegExpExecArray | null;
      while ((match = expressRegex.exec(content)) !== null) {
        const routePath = match[2];
        if (routePath.startsWith("/") && !routePath.includes("*")) {
          addEndpoint(match[1], routePath, file.path, "Express handler", "Express.js");
        }
      }
    }

    // 4. Go Gin / Echo / Fiber / net/http
    if (lowerPath.endsWith(".go")) {
      const ginRegex = /\.(GET|POST|PUT|DELETE|PATCH)\s*\(\s*["']([^"']+)["']\s*,\s*([A-Za-z0-9_.]+)/g;
      let match: RegExpExecArray | null;
      while ((match = ginRegex.exec(content)) !== null) {
        addEndpoint(match[1], match[2], file.path, match[3], "Go / Gin");
      }
      const httpHandleRegex = /http\.HandleFunc\s*\(\s*["']([^"']+)["']\s*,\s*([A-Za-z0-9_.]+)/g;
      while ((match = httpHandleRegex.exec(content)) !== null) {
        addEndpoint("GET", match[1], file.path, match[2], "Go net/http");
      }
    }

    // 5. Rust Actix-web / Axum
    if (lowerPath.endsWith(".rs")) {
      const actixRegex = /#\[(get|post|put|delete|patch)\s*\(\s*["']([^"']+)["']\s*\)\]\s*(?:async\s+)?fn\s+([A-Za-z0-9_]+)/g;
      let match: RegExpExecArray | null;
      while ((match = actixRegex.exec(content)) !== null) {
        addEndpoint(match[1], match[2], file.path, match[3], "Actix-web");
      }
      const axumRegex = /\.route\s*\(\s*["']([^"']+)["']\s*,\s*(get|post|put|delete|patch)\s*\(\s*([A-Za-z0-9_:]+)/g;
      while ((match = axumRegex.exec(content)) !== null) {
        addEndpoint(match[2], match[1], file.path, match[3], "Axum");
      }
    }

    // 6. C# ASP.NET Core
    if (lowerPath.endsWith(".cs")) {
      const netRegex = /\[Http(Get|Post|Put|Delete|Patch)(?:\s*\(\s*["']([^"']*)["']\s*\))?\]/g;
      let match: RegExpExecArray | null;
      while ((match = netRegex.exec(content)) !== null) {
        addEndpoint(match[1], match[2] || "/", file.path, "Action", "ASP.NET Core");
      }
    }
  }

  return endpoints;
}

/**
 * Determine whether the converted files represent a frontend app or backend-only/CLI/SQL output.
 */
function detectPreviewMode(
  files: ProjectFile[],
  targetFrontend: string,
  targetLang: string
): "frontend" | "backend" | "empty" {
  if (!files || files.length === 0) return "empty";

  const tf = (targetFrontend || "").toLowerCase();
  const tl = (targetLang || "").toLowerCase();

  if (tl === "sql") return "backend";

  const hasHtml = files.some((f) => /\.(html|htm)$/i.test(f.path));
  const hasReactOrUi = files.some(
    (f) => /\.(jsx|tsx|vue|svelte)$/i.test(f.path) && !f.isScaffold
  );
  const hasAnyReactOrUi = files.some((f) => /\.(jsx|tsx|vue|svelte)$/i.test(f.path));

  const isFrontendNone = tf.startsWith("none") || tf.includes("cli / pure console");

  if (isFrontendNone && !hasHtml && !hasReactOrUi) {
    return "backend";
  }

  if (hasHtml || hasAnyReactOrUi) {
    return "frontend";
  }

  // If frontend target was selected and there are JS/TS files with DOM/HTML markers
  const hasClientJs =
    !isFrontendNone &&
    files.some(
      (f) =>
        /\.(js|mjs)$/i.test(f.path) &&
        !f.isScaffold &&
        /(document\.|window\.|getElementById|querySelector|React\.createElement|createRoot|innerHTML)/i.test(
          f.content
        )
    );
  if (hasClientJs) return "frontend";

  return "backend";
}

function findMainHtmlFile(files: ProjectFile[]): ProjectFile | undefined {
  const htmlFiles = files.filter((f) => /\.(html|htm)$/i.test(f.path));
  if (htmlFiles.length === 0) return undefined;
  const preferred = [
    /^index\.html$/i,
    /^frontend\/index\.html$/i,
    /^client\/index\.html$/i,
    /^public\/index\.html$/i,
    /^src\/index\.html$/i,
    /index\.html$/i,
  ];
  for (const rx of preferred) {
    const found = htmlFiles.find((f) => rx.test(normalizePath(f.path)));
    if (found) return found;
  }
  return htmlFiles[0];
}

function cleanCssForBrowser(css: string): string {
  return (css || "")
    // Remove Tailwind v3/v4 directives handled by CDN
    .replace(/@tailwind\s+[^;]+;/gi, "")
    .replace(/@import\s+["']tailwindcss["']\s*;/gi, "")
    .replace(/@import\s+["']\.[^"']+["']\s*;/gi, "")
    .replace(/@apply\s+[^;]+;/gi, "")
    // Remove @theme blocks after we extract custom colors for tailwind.config
    .replace(/@theme(?:\s+inline)?\s*\{[^}]*\}/gi, "");
}

function collectCssContent(files: ProjectFile[]): string {
  const cssFiles = files.filter((f) => /\.css$/i.test(f.path) && !/\.map$/i.test(f.path));
  return cssFiles
    .map((f) => {
      const cleaned = cleanCssForBrowser(f.content || "");
      return `/* === ${f.path} === */\n${escapeForStyleTag(cleaned)}`;
    })
    .join("\n\n");
}

/**
 * Collect CSS variables, rules, and inline <style> blocks from the original legacy
 * sourceFiles (.css, .jsp, .html, .htm) so converted components that still reference
 * legacy CSS variables or class names never render white-on-white or unstyled.
 */
function collectLegacyCssFromSources(sourceFiles: ProjectFile[], translatedFiles: ProjectFile[]): string {
  if (!sourceFiles || sourceFiles.length === 0) return "";
  const seenCss = new Set<string>();
  for (const tf of translatedFiles) {
    if (/\.css$/i.test(tf.path)) {
      seenCss.add((tf.content || "").replace(/\s+/g, " ").trim());
    }
  }

  const blocks: string[] = [];
  for (const sf of sourceFiles) {
    if (/\.css$/i.test(sf.path) && !/\.map$/i.test(sf.path)) {
      const raw = sf.content || "";
      const norm = raw.replace(/\s+/g, " ").trim();
      if (!norm || seenCss.has(norm)) continue;
      seenCss.add(norm);
      blocks.push(`/* === Legacy CSS: ${sf.path} === */\n${escapeForStyleTag(cleanCssForBrowser(raw))}`);
    } else if (/\.(jsp|html?|ftl|ejs|erb|php)$/i.test(sf.path)) {
      const styleMatches = (sf.content || "").matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi);
      for (const m of styleMatches) {
        const inner = (m[1] || "").trim();
        // Skip JSP scriptlet-broken CSS blocks with raw <% %>
        if (!inner || /<%/.test(inner)) continue;
        const norm = inner.replace(/\s+/g, " ").trim();
        if (seenCss.has(norm)) continue;
        seenCss.add(norm);
        blocks.push(`/* === Legacy <style>: ${sf.path} === */\n${escapeForStyleTag(cleanCssForBrowser(inner))}`);
      }
    }
  }
  return blocks.join("\n\n");
}

/**
 * Extract custom color tokens from Tailwind v4 `@theme` CSS blocks and
 * `tailwind.config.*` files so the Tailwind CDN runtime resolves custom utility
 * classes like `bg-navy`, `bg-sidebar`, `bg-brand`, or `text-accent`.
 */
function extractTailwindThemeScript(allFiles: ProjectFile[]): string {
  const colors: Record<string, string> = {};

  for (const f of allFiles) {
    const content = f.content || "";

    // 1. Parse Tailwind v4 @theme { --color-foo: #123456; }
    if (/\.css$/i.test(f.path)) {
      const themeBlocks = content.matchAll(/@theme(?:\s+inline)?\s*\{([^}]*)\}/gi);
      for (const tb of themeBlocks) {
        const colorVars = (tb[1] || "").matchAll(/--color-([a-zA-Z0-9_-]+)\s*:\s*([^;]+);/g);
        for (const cv of colorVars) {
          const name = cv[1].trim();
          const val = cv[2].trim();
          if (name && val && !/var\(/.test(val)) {
            colors[name] = val;
          }
        }
      }
    }

    // 2. Parse simple hex/rgb color tokens inside tailwind.config.{js,ts,cjs,mjs}
    if (/tailwind\.config\.(?:js|ts|cjs|mjs)$/i.test(f.path)) {
      const colorsBlockMatch = content.match(/colors\s*:\s*\{([\s\S]{1,3000}?)\}/);
      if (colorsBlockMatch && colorsBlockMatch[1]) {
        const entryMatches = colorsBlockMatch[1].matchAll(/["']?([a-zA-Z0-9_-]+)["']?\s*:\s*["'](#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|hsla?\([^)]+\))["']/g);
        for (const em of entryMatches) {
          colors[em[1]] = em[2];
        }
      }
    }
  }

  if (Object.keys(colors).length === 0) {
    return "";
  }

  const configObj = { theme: { extend: { colors } } };
  return `<script>window.tailwind = window.tailwind || {}; window.tailwind.config = ${escapeForInlineScriptJson(configObj)};</script>`;
}

/**
 * Ensure common capacity/enrollment progress field pairs referenced by the
 * generated React UI exist with realistic non-zero numbers inside previewMockApi
 * records (only fills MISSING keys; never overwrites real values or adds
 * unreferenced properties).
 */
function alignPreviewMockApiWithUi(
  previewMockApi: PreviewMockApiMap,
  translatedFiles: ProjectFile[]
): PreviewMockApiMap {
  const routes = normalizePreviewMockApiMap(previewMockApi);
  const routeKeys = Object.keys(routes);
  if (routeKeys.length === 0) return routes;

  const uiSource = translatedFiles
    .filter((f) => /\.(tsx?|jsx?|vue)$/i.test(f.path))
    .map((f) => f.content || "")
    .join("\n");

  if (!uiSource) return routes;

  const CAPACITY_PAIRS: Array<[string, string, number, number]> = [
    ["enrolled", "capacity", 28, 40],
    ["seatsTaken", "totalSeats", 24, 36],
    ["studentsEnrolled", "maxStudents", 32, 45],
    ["enrolledCount", "capacity", 26, 40],
    ["occupied", "total", 18, 30],
    ["filled", "total", 15, 25],
    ["completed", "total", 12, 20],
    ["used", "total", 42, 64],
  ];

  // Keep only pairs actually referenced by the generated React/Vue code
  const activePairs = CAPACITY_PAIRS.filter(([curKey, maxKey]) => {
    const curRx = new RegExp(`\\.${curKey}\\b`);
    const maxRx = new RegExp(`\\.${maxKey}\\b`);
    return curRx.test(uiSource) && maxRx.test(uiSource);
  });

  if (activePairs.length === 0) return routes;

  const fillRecord = (rec: any, idx: number) => {
    if (!rec || typeof rec !== "object" || Array.isArray(rec)) return rec;
    const copy = { ...rec };
    for (const [curKey, maxKey, baseCur, baseMax] of activePairs) {
      const hasCur = copy[curKey] !== undefined && copy[curKey] !== null;
      const hasMax = copy[maxKey] !== undefined && copy[maxKey] !== null;
      if (!hasCur && !hasMax) continue;
      if (!hasMax) {
        const curNum = Number(copy[curKey]);
        copy[maxKey] = !isNaN(curNum) && curNum > 0 ? Math.max(curNum + 12, baseMax) : baseMax;
      }
      if (!hasCur) {
        const maxNum = Number(copy[maxKey]);
        const targetMax = !isNaN(maxNum) && maxNum > 0 ? maxNum : baseMax;
        copy[curKey] = Math.max(1, Math.min(targetMax, Math.round(targetMax * (0.62 + ((idx % 3) * 0.1)))));
      }
    }
    return copy;
  };

  for (const key of routeKeys) {
    const val = routes[key];
    if (Array.isArray(val)) {
      routes[key] = val.map((item, idx) => fillRecord(item, idx));
    } else if (val && typeof val === "object") {
      routes[key] = fillRecord(val, 0);
    }
  }

  return routes;
}

function extractBodyContentFromHtml(html: string): {
  title: string;
  headExtras: string;
  bodyAttrs: string;
  bodyInner: string;
} {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim() : "Live Preview";

  const headMatch = html.match(/<head[^>]*>([\s\S]*?)<\/head>/i);
  let headExtras = "";
  if (headMatch) {
    // Preserve Google Fonts / external stylesheet links (not local relative files)
    const linkMatches = headMatch[1].match(/<link[^>]+href=["']https?:\/\/[^"']+["'][^>]*>/gi) || [];
    const styleMatches = headMatch[1].match(/<style[^>]*>[\s\S]*?<\/style>/gi) || [];
    headExtras = [...linkMatches, ...styleMatches].join("\n");
  }

  const bodyMatch = html.match(/<body([^>]*)>([\s\S]*?)<\/body>/i);
  const bodyAttrs = bodyMatch ? bodyMatch[1] : "";
  let bodyInner = bodyMatch ? bodyMatch[2] : "";
  // Strip local module/script tags because our bundler injects and runs them
  bodyInner = bodyInner.replace(/<script[^>]*src=["'](?!https?:\/\/)[^"']+["'][^>]*><\/script>/gi, "");
  bodyInner = bodyInner.replace(/<script[^>]*type=["']module["'][^>]*>[\s\S]*?<\/script>/gi, "");

  return { title, headExtras, bodyAttrs, bodyInner: bodyInner.trim() };
}

/**
 * Assemble a Vue 3 SFC-compatible standalone HTML preview.
 */
function buildVuePreviewHtml(
  files: ProjectFile[],
  combinedCss: string,
  title: string,
  headExtras: string,
  mockSeedData?: MockSeedData,
  previewMockApi?: PreviewMockApiMap,
  tailwindThemeScript: string = "",
  legacyCss: string = ""
): string {
  const vueFiles = files.filter((f) => /\.vue$/i.test(f.path));
  const rootVue =
    vueFiles.find((f) => /app\.vue$/i.test(f.path)) ||
    vueFiles.find((f) => /page\.vue$/i.test(f.path)) ||
    vueFiles[0];

  const extractBlock = (sfc: string, tag: string) => {
    const m = sfc.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
    return m ? m[1].trim() : "";
  };

  let vueStyles = combinedCss;
  const serializedFiles: Record<string, { template: string; script: string }> = {};

  for (const vf of vueFiles) {
    const norm = normalizePath(vf.path);
    const tpl = extractBlock(vf.content, "template");
    const scr = extractBlock(vf.content, "script");
    const sty = extractBlock(vf.content, "style");
    if (sty) {
      vueStyles += `\n/* === ${vf.path} === */\n${escapeForStyleTag(sty)}\n`;
    }
    serializedFiles[norm] = { template: tpl, script: scr };
  }

  const rootKey = rootVue ? normalizePath(rootVue.path) : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  ${RUNTIME_ERROR_BRIDGE_SCRIPT}
  ${buildMockApiInterceptorScript(mockSeedData, previewMockApi)}
  <script src="https://cdn.tailwindcss.com"></script>
  ${tailwindThemeScript}
  <script src="https://unpkg.com/vue@3/dist/vue.global.prod.js"></script>
  <script src="https://unpkg.com/@babel/standalone@7.26.10/babel.min.js"></script>
  ${headExtras}
  <style>
    html, body { margin: 0; padding: 0; min-height: 100%; }
    ${legacyCss}
    ${vueStyles}
  </style>
</head>
<body class="bg-white text-slate-900">
  <div id="app"></div>
  <script>
    (function() {
      var vueMap = ${escapeForInlineScriptJson(serializedFiles)};
      var rootKey = ${escapeForInlineScriptJson(rootKey)};
      try {
        var entry = vueMap[rootKey];
        if (!entry || !window.Vue) {
          throw new Error('Vue 3 runtime or root App.vue component missing.');
        }
        var tpl = entry.template || '<div class="p-6 text-slate-700">Vue Component Loaded</div>';
        var scriptCode = (entry.script || '')
          .replace(/import\\s+[\\s\\S]*?from\\s+['"][^'"]+['"];?/g, '')
          .replace(/export\\s+default\\s+/, 'return ');
        var comp = {};
        if (scriptCode.trim()) {
          try {
            var fnBody = scriptCode;
            if (!/\\breturn\\s+/.test(fnBody)) {
              fnBody = 'return { setup() { ' + fnBody + ' } }';
            }
            var rawFn = new Function('ref','reactive','computed','watch','onMounted','defineProps','defineEmits', fnBody);
            comp = rawFn(Vue.ref, Vue.reactive, Vue.computed, Vue.watch, Vue.onMounted, function(){ return {}; }, function(){ return function(){}; }) || {};
          } catch (e) {
            window.__reportPreviewError && window.__reportPreviewError({ message: e.message, stack: e.stack });
          }
        }
        comp.template = tpl;
        Vue.createApp(comp).mount('#app');
        window.parent.postMessage({ type: 'PREVIEW_READY' }, '*');
      } catch (err) {
        window.__reportPreviewError && window.__reportPreviewError({ message: err.message, stack: err.stack });
      }
    })();
  </script>
</body>
</html>`;
}

/**
 * Assemble a pure HTML/CSS/Vanilla JS preview, inlining all local assets.
 */
function buildStaticHtmlPreview(
  htmlFile: ProjectFile,
  files: ProjectFile[],
  combinedCss: string,
  mockSeedData?: MockSeedData,
  previewMockApi?: PreviewMockApiMap,
  tailwindThemeScript: string = "",
  legacyCss: string = ""
): string {
  const fileMap = new Map<string, ProjectFile>();
  for (const f of files) {
    fileMap.set(normalizePath(f.path).toLowerCase(), f);
  }

  let html = htmlFile.content || "";

  // Inline local stylesheet links if the CSS file exists in translatedFiles
  html = html.replace(
    /<link[^>]*rel=["']stylesheet["'][^>]*href=["'](?!https?:\/\/)([^"']+)["'][^>]*>/gi,
    (match, href) => {
      const cleanHref = normalizePath(href).toLowerCase();
      const cssFile =
        fileMap.get(cleanHref) ||
        files.find((f) => f.path.toLowerCase().endsWith("/" + cleanHref));
      if (cssFile) {
        const cleaned = cssFile.content
          .replace(/@tailwind\s+[^;]+;/gi, "")
          .replace(/@import\s+["']tailwindcss["']\s*;/gi, "");
        return `<style>/* ${cssFile.path} */\n${escapeForStyleTag(cleaned)}\n</style>`;
      }
      return match;
    }
  );

  // Inline local scripts if present in translatedFiles
  html = html.replace(
    /<script([^>]*)src=["'](?!https?:\/\/)([^"']+)["']([^>]*)>\s*<\/script>/gi,
    (match, pre, src, post) => {
      const cleanSrc = normalizePath(src).toLowerCase();
      const jsFile =
        fileMap.get(cleanSrc) ||
        files.find((f) => f.path.toLowerCase().endsWith("/" + cleanSrc));
      if (jsFile) {
        const safeJs = (jsFile.content || "").replace(/<\/script/gi, "<\\/script");
        const isModule = /type=["']module["']/i.test(pre + post);
        return `<script${isModule ? ' type="module"' : ""}>/* ${jsFile.path} */\n${safeJs}\n</script>`;
      }
      return match;
    }
  );

  // Inject error bridge and extra CSS + Tailwind CDN if missing
  const tailwindTag = /cdn\.tailwindcss\.com/i.test(html)
    ? ""
    : `<script src="https://cdn.tailwindcss.com"></script>`;
  const extraStyleTag = legacyCss || combinedCss
    ? `<style>\n${legacyCss}\n${combinedCss}\n</style>`
    : "";

  const headInject = `${RUNTIME_ERROR_BRIDGE_SCRIPT}\n${buildMockApiInterceptorScript(mockSeedData, previewMockApi)}\n${tailwindTag}\n${tailwindThemeScript}\n${extraStyleTag}`;

  if (/<head[^>]*>/i.test(html)) {
    html = html.replace(/<head[^>]*>/i, (m) => `${m}\n${headInject}`);
  } else {
    html = `<!DOCTYPE html><html><head><meta charset="UTF-8" />${headInject}</head><body>${html}</body></html>`;
  }

  // Also signal ready
  if (/<\/body>/i.test(html)) {
    html = html.replace(
      /<\/body>/i,
      `<script>window.parent.postMessage({ type: 'PREVIEW_READY' }, '*');</script>\n</body>`
    );
  }

  return html;
}

/**
 * Assemble a React 18 / Next.js / Vite multi-file preview using CDN React + ReactDOM +
 * Babel Standalone + Tailwind CSS and an in-browser CommonJS module resolver.
 */
/**
 * Deterministic preview-only sanitizer for generated `.tsx` / `.jsx` files to
 * prevent `<var>.map is not a function` runtime crashes without modifying the
 * exported ZIP files:
 *  1. Detects state variables used with `.map(`, `.filter(`, or `.reduce(`.
 *  2. Ensures their `useState(...)` defaults to `[]` instead of `null`/`undefined`/`{}`/empty.
 *  3. Wraps non-updater `set<ListState>(expr)` calls with `window.__toSafeArray(expr)`.
 *  4. Defensively guards direct `<listVar>.map(` / `.filter(` / `.reduce(` calls in JSX/expressions.
 */
function sanitizeReactCodeForPreview(source: string): string {
  if (!source || typeof source !== "string") return source;
  let code = source;

  // 1. Collect all identifiers on which `.map(`, `.filter(`, or `.reduce(` is called
  const listVarNames = new Set<string>();
  const skipNames = new Set([
    "Array", "Object", "JSON", "Promise", "Math", "Children", "React", "console", "window", "document",
    "String", "Number", "Boolean", "Date", "RegExp", "Set", "Map", "return", "const", "let", "var",
  ]);
  const callScanRx = /(^|[^\w.$])([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\??\.(?:map|filter|reduce)\s*\(/g;
  let scanMatch: RegExpExecArray | null;
  while ((scanMatch = callScanRx.exec(code)) !== null) {
    const varName = scanMatch[2];
    if (varName && !skipNames.has(varName)) {
      listVarNames.add(varName);
    }
  }

  // 2. Collect useState declarations for list variables & normalize their initializers to []
  const listSetters = new Set<string>();
  const stateDeclRx = /const\s*\[\s*([a-zA-Z_$][a-zA-Z0-9_$]*)\s*,\s*([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\]\s*=\s*((?:React\.)?useState(?:\s*<[^>()]*>)?)\s*\(([^;]*?)\)(?=\s*(?:;|\r?\n|$))/g;

  code = code.replace(stateDeclRx, (full, stateVar, setterVar, callee, initArg) => {
    const trimmedInit = String(initArg || "").trim();
    const isList = listVarNames.has(stateVar) || /^\[\s*\]$/.test(trimmedInit);
    if (!isList) {
      return full;
    }
    listSetters.add(setterVar);

    // If initialized empty, null, undefined, or {} -> force []
    if (
      trimmedInit === "" ||
      trimmedInit === "null" ||
      trimmedInit === "undefined" ||
      trimmedInit === "{}" ||
      /^\{\s*\}\s+as\s+/i.test(trimmedInit) ||
      /^null\s+as\s+/i.test(trimmedInit)
    ) {
      return `const [${stateVar}, ${setterVar}] = ${callee}([])`;
    }
    return full;
  });

  // 3. Wrap direct `set<ListState>(arg)` calls with `window.__toSafeArray(arg)`
  //    using balanced-parenthesis matching so nested calls like `await res.json()` stay intact.
  if (listSetters.size > 0) {
    const wrapSetterCalls = (input: string, setterName: string): string => {
      const targetRx = new RegExp(`(?<![\\w.$])${setterName}\\s*\\(`, "g");
      let out = "";
      let lastIdx = 0;
      let m: RegExpExecArray | null;

      while ((m = targetRx.exec(input)) !== null) {
        const openParenIdx = m.index + m[0].length - 1;

        // Find matching closing paren while respecting quotes and template strings
        let depth = 0;
        let closeParenIdx = -1;
        let inQuote: string | null = null;
        for (let i = openParenIdx; i < input.length; i++) {
          const ch = input[i];
          const prev = input[i - 1];
          if (inQuote) {
            if (ch === inQuote && prev !== "\\") {
              inQuote = null;
            }
            continue;
          }
          if (ch === "'" || ch === '"' || ch === "`") {
            inQuote = ch;
            continue;
          }
          if (ch === "(") depth++;
          else if (ch === ")") {
            depth--;
            if (depth === 0) {
              closeParenIdx = i;
              break;
            }
          }
        }

        if (closeParenIdx === -1) continue;

        const argText = input.slice(openParenIdx + 1, closeParenIdx).trim();
        // Skip empty, updater functions (prev => ...), array literals [...], or already-guarded calls
        const shouldSkip =
          !argText ||
          /^\[/.test(argText) ||
          /=>/.test(argText.slice(0, 40)) ||
          /^function\b/.test(argText) ||
          /^window\.__toSafeArray\s*\(/.test(argText) ||
          /^Array\.isArray\s*\(/.test(argText);

        if (shouldSkip) continue;

        out += input.slice(lastIdx, openParenIdx + 1);
        out += `(window.__toSafeArray ? window.__toSafeArray(${argText}) : (Array.isArray(${argText}) ? ${argText} : []))`;
        lastIdx = closeParenIdx;
        targetRx.lastIndex = closeParenIdx + 1;
      }

      out += input.slice(lastIdx);
      return out;
    };

    for (const setter of listSetters) {
      code = wrapSetterCalls(code, setter);
    }
  }

  // 4. Defensively guard direct `<listVar>.map(` / `.filter(` / `.reduce(` calls in JSX & return expressions
  //    (only for variables NOT already wrapped in Array.isArray / __toSafeArray, avoiding member chains).
  if (listVarNames.size > 0) {
    const namesAlt = Array.from(listVarNames)
      .filter((n) => /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(n))
      .sort((a, b) => b.length - a.length)
      .join("|");
    if (namesAlt) {
      const guardRx = new RegExp(`((?:[{([,=?:;!&|\\n]|\\breturn)\\s*)(${namesAlt})\\s*(\\??\\.(?:map|filter|reduce)\\s*\\()`, "g");
      code = code.replace(guardRx, (full, prefix, varName, methodPart) => {
        if (/Array\.isArray\s*\(\s*$/.test(prefix) || /__toSafeArray\s*\(\s*$/.test(prefix)) {
          return full;
        }
        // Only guard `.map`/`.filter`/`.reduce` directly inside expression/JSX slots,
        // replacing optional chaining `?.` with `.` on the guaranteed array.
        const safeMethod = methodPart.replace(/^\?\./, ".");
        return `${prefix}(Array.isArray(${varName}) ? ${varName} : [])${safeMethod}`;
      });
    }
  }

  return code;
}

function buildReactPreviewHtml(
  files: ProjectFile[],
  htmlFile: ProjectFile | undefined,
  combinedCss: string,
  mockSeedData?: MockSeedData,
  previewMockApi?: PreviewMockApiMap,
  tailwindThemeScript: string = "",
  legacyCss: string = ""
): { html: string; entryFile: string } {
  const jsModules: Record<string, string> = {};
  for (const f of files) {
    if (f.isScaffold && /vite\.config|tailwind\.config|postcss\.config|eslint/i.test(f.path)) {
      continue;
    }
    if (/\.(jsx?|tsx?|mjs|cjs)$/i.test(f.path) && !/\.d\.ts$/i.test(f.path)) {
      const rawContent = f.content || "";
      jsModules[normalizePath(f.path)] = /\.(tsx|jsx)$/i.test(f.path)
        ? sanitizeReactCodeForPreview(rawContent)
        : rawContent;
    }
  }

  const moduleKeys = Object.keys(jsModules);

  // Determine best entry point
  let entryFile = "";
  let htmlScriptSrc = "";
  if (htmlFile) {
    const m = htmlFile.content.match(/<script[^>]*type=["']module["'][^>]*src=["']([^"']+)["']/i);
    if (m && m[1]) {
      htmlScriptSrc = normalizePath(m[1]);
    }
  }

  const candidates = [
    htmlScriptSrc,
    ...moduleKeys.filter((k) => /(^|\/)(main|index)\.(tsx|jsx|ts|js)$/i.test(k)),
    ...moduleKeys.filter((k) => /(^|\/)App\.(tsx|jsx|ts|js)$/i.test(k)),
    ...moduleKeys.filter((k) => /(^|\/)app\/page\.(tsx|jsx|ts|js)$/i.test(k)),
    ...moduleKeys.filter((k) => /(^|\/)pages\/index\.(tsx|jsx|ts|js)$/i.test(k)),
    ...moduleKeys.filter((k) => /\.(tsx|jsx)$/i.test(k)),
    ...moduleKeys,
  ].filter(Boolean);

  for (const cand of candidates) {
    if (jsModules[cand] !== undefined) {
      entryFile = cand;
      break;
    }
  }

  const parsedHtml = htmlFile
    ? extractBodyContentFromHtml(htmlFile.content)
    : { title: "Live React Preview", headExtras: "", bodyAttrs: "", bodyInner: '<div id="root"></div>' };

  const hasRootDiv = /id=["'](root|app|__next)["']/i.test(parsedHtml.bodyInner);
  const bodyInner = hasRootDiv ? parsedHtml.bodyInner : `<div id="root"></div>\n${parsedHtml.bodyInner}`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(parsedHtml.title)}</title>
  ${RUNTIME_ERROR_BRIDGE_SCRIPT}
  ${buildMockApiInterceptorScript(mockSeedData, previewMockApi)}
  <script src="https://cdn.tailwindcss.com"></script>
  ${tailwindThemeScript}
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  <script src="https://unpkg.com/@babel/standalone@7.26.10/babel.min.js"></script>
  ${parsedHtml.headExtras}
  <style>
    html, body { margin: 0; padding: 0; min-height: 100%; }
    #preview-error-fallback {
      display: none;
      margin: 16px;
      padding: 16px;
      border-radius: 10px;
      background: #1f1215;
      border: 1px solid #7f1d1d;
      color: #fecaca;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
      line-height: 1.5;
      white-space: pre-wrap;
      word-break: break-word;
    }
    ${legacyCss}
    ${combinedCss}
  </style>
</head>
<body${parsedHtml.bodyAttrs || ' class="bg-white text-slate-900"'}>
  ${bodyInner}
  <div id="preview-error-fallback"></div>

  <script>
    (function() {
      var files = ${escapeForInlineScriptJson(jsModules)};
      var entryPath = ${escapeForInlineScriptJson(entryFile)};
      var moduleCache = {};
      var didMount = false;

      function showFallback(err) {
        var msg = (err && err.message) ? err.message : String(err);
        var stack = (err && err.stack) ? err.stack : '';
        var el = document.getElementById('preview-error-fallback');
        if (el) {
          el.style.display = 'block';
          el.textContent = 'Preview Runtime Error:\\n' + msg + (stack ? '\\n\\n' + stack.split('\\n').slice(0, 6).join('\\n') : '');
        }
        if (window.__reportPreviewError) {
          window.__reportPreviewError({ message: msg, stack: stack });
        }
      }

      if (!window.React || !window.ReactDOM || !window.Babel) {
        showFallback(new Error('Required CDN preview libraries (React / ReactDOM / Babel Standalone) failed to load. Check network access.'));
        return;
      }

      var React = window.React;
      var ReactDOM = window.ReactDOM;

      // Built-in icon proxy for lucide-react so imported icons always render cleanly
      function createIconComponent(name) {
        return function IconShim(props) {
          var p = props || {};
          var size = p.size || 18;
          var cls = p.className || '';
          return React.createElement('svg', {
            width: size,
            height: size,
            viewBox: '0 0 24 24',
            fill: 'none',
            stroke: 'currentColor',
            strokeWidth: p.strokeWidth || 2,
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
            className: cls,
            'data-icon': name,
            style: p.style
          }, React.createElement('circle', { cx: 12, cy: 12, r: 9 }));
        };
      }

      var lucideProxy = new Proxy({}, {
        get: function(_, prop) {
          if (prop === '__esModule') return true;
          if (prop === 'default') return lucideProxy;
          if (typeof prop === 'symbol') return undefined;
          return createIconComponent(String(prop));
        }
      });

      // Motion / framer-motion shim
      var motionTagProxy = new Proxy({}, {
        get: function(_, tag) {
          return function MotionElem(props) {
            var clean = {};
            if (props) {
              var skip = { initial: 1, animate: 1, exit: 1, transition: 1, whileHover: 1, whileTap: 1, whileInView: 1, variants: 1, layout: 1, layoutId: 1, viewport: 1 };
              Object.keys(props).forEach(function(k) {
                if (!skip[k]) clean[k] = props[k];
              });
            }
            return React.createElement(String(tag), clean, props && props.children);
          };
        }
      });

      var motionModule = {
        __esModule: true,
        motion: motionTagProxy,
        AnimatePresence: function(props) { return props && props.children ? props.children : null; },
        useAnimation: function() { return { start: function(){}, stop: function(){} }; },
        useInView: function() { return true; },
        useScroll: function() { return { scrollY: { get: function(){ return 0; } } }; }
      };

      // Lightweight router shim (react-router-dom & next/link + next/navigation)
      var routerModule = {
        __esModule: true,
        BrowserRouter: function(p) { return p.children; },
        HashRouter: function(p) { return p.children; },
        MemoryRouter: function(p) { return p.children; },
        Routes: function(p) {
          var arr = React.Children.toArray(p.children);
          return arr[0] || null;
        },
        Route: function(p) { return p.element || p.children || null; },
        Link: function(p) {
          var rest = Object.assign({}, p);
          delete rest.to;
          return React.createElement('a', Object.assign({ href: p.to || '#' }, rest), p.children);
        },
        NavLink: function(p) {
          var rest = Object.assign({}, p);
          delete rest.to;
          return React.createElement('a', Object.assign({ href: p.to || '#' }, rest), p.children);
        },
        Navigate: function() { return null; },
        Outlet: function() { return null; },
        useNavigate: function() { return function() {}; },
        useParams: function() { return {}; },
        useLocation: function() { return { pathname: '/', search: '', hash: '' }; },
        useSearchParams: function() { return [new URLSearchParams(), function() {}]; }
      };

      var nextLinkShim = {
        __esModule: true,
        default: function(p) {
          var rest = Object.assign({}, p);
          delete rest.href;
          return React.createElement('a', Object.assign({ href: typeof p.href === 'string' ? p.href : '#' }, rest), p.children);
        }
      };

      var nextImageShim = {
        __esModule: true,
        default: function(p) {
          return React.createElement('img', p);
        }
      };

      var clsxShim = function() {
        var out = [];
        for (var i = 0; i < arguments.length; i++) {
          var a = arguments[i];
          if (!a) continue;
          if (typeof a === 'string' || typeof a === 'number') out.push(a);
          else if (Array.isArray(a)) out.push(clsxShim.apply(null, a));
          else if (typeof a === 'object') {
            Object.keys(a).forEach(function(k) { if (a[k]) out.push(k); });
          }
        }
        return out.join(' ');
      };

      var axiosShim = {
        __esModule: true,
        default: {
          get: function(url, cfg) {
            return fetch(url, { method: 'GET', headers: cfg && cfg.headers }).then(function(r) {
              return r.text().then(function(t) {
                var d = t; try { d = JSON.parse(t); } catch(_) {}
                if (!r.ok) { var e = new Error('HTTP ' + r.status); e.response = { status: r.status, data: d }; throw e; }
                return { data: d, status: r.status, headers: r.headers };
              });
            });
          },
          post: function(url, body, cfg) {
            return fetch(url, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, cfg && cfg.headers), body: JSON.stringify(body) }).then(function(r) {
              return r.text().then(function(t) {
                var d = t; try { d = JSON.parse(t); } catch(_) {}
                if (!r.ok) { var e = new Error('HTTP ' + r.status); e.response = { status: r.status, data: d }; throw e; }
                return { data: d, status: r.status, headers: r.headers };
              });
            });
          },
          put: function(url, body, cfg) {
            return fetch(url, { method: 'PUT', headers: Object.assign({ 'Content-Type': 'application/json' }, cfg && cfg.headers), body: JSON.stringify(body) }).then(function(r) {
              return r.json().then(function(d) { return { data: d, status: r.status }; });
            });
          },
          delete: function(url, cfg) {
            return fetch(url, { method: 'DELETE', headers: cfg && cfg.headers }).then(function(r) {
              return r.json().then(function(d) { return { data: d, status: r.status }; });
            });
          },
          create: function() { return axiosShim.default; }
        }
      };

      function resolvePath(fromFile, spec) {
        if (!spec) return null;
        if (/\\.(css|scss|sass|less|svg|png|jpg|jpeg|gif|webp|ico)$/i.test(spec)) {
          return '__ASSET_STUB__';
        }
        var target = spec;
        if (target.indexOf('@/') === 0) {
          var sub = target.slice(2);
          var aliasCandidates = ['src/' + sub, 'frontend/src/' + sub, sub];
          for (var a = 0; a < aliasCandidates.length; a++) {
            var hit = matchFileKey(aliasCandidates[a]);
            if (hit) return hit;
          }
        }
        if (target.charAt(0) === '.') {
          var baseParts = fromFile.split('/');
          baseParts.pop();
          var relParts = target.split('/');
          for (var i = 0; i < relParts.length; i++) {
            var part = relParts[i];
            if (part === '.' || part === '') continue;
            if (part === '..') baseParts.pop();
            else baseParts.push(part);
          }
          target = baseParts.join('/');
        }
        return matchFileKey(target);
      }

      function matchFileKey(base) {
        var exts = ['', '.tsx', '.ts', '.jsx', '.js', '.mjs', '.cjs', '/index.tsx', '/index.ts', '/index.jsx', '/index.js'];
        for (var i = 0; i < exts.length; i++) {
          var key = base + exts[i];
          if (Object.prototype.hasOwnProperty.call(files, key)) return key;
        }
        // Case-insensitive fallback
        var lowerTarget = base.toLowerCase();
        var keys = Object.keys(files);
        for (var j = 0; j < keys.length; j++) {
          var k = keys[j].toLowerCase();
          for (var e = 0; e < exts.length; e++) {
            if (k === lowerTarget + exts[e]) return keys[j];
          }
        }
        return null;
      }

      function customRequire(fromFile, spec) {
        if (spec === 'react' || spec === 'react/jsx-runtime' || spec === 'react/jsx-dev-runtime') {
          return Object.assign({ __esModule: true, default: React }, React);
        }
        if (spec === 'react-dom' || spec === 'react-dom/client') {
          return Object.assign({ __esModule: true, default: ReactDOM }, ReactDOM);
        }
        if (spec === 'lucide-react') return lucideProxy;
        if (spec === 'framer-motion' || spec === 'motion/react' || spec === 'motion') return motionModule;
        if (spec === 'react-router-dom' || spec === 'react-router') return routerModule;
        if (spec === 'next/link') return nextLinkShim;
        if (spec === 'next/image') return nextImageShim;
        if (spec === 'next/navigation' || spec === 'next/router') return routerModule;
        if (spec === 'axios') return axiosShim;
        if (spec === 'clsx' || spec === 'classnames' || spec === 'tailwind-merge') {
          return { __esModule: true, default: clsxShim, clsx: clsxShim, twMerge: clsxShim };
        }
        if (spec === 'prop-types') {
          var pt = new Proxy(function(){}, { get: function(){ return pt; } });
          return { __esModule: true, default: pt };
        }

        var resolved = resolvePath(fromFile, spec);
        if (resolved === '__ASSET_STUB__') return '';
        if (resolved) {
          return executeModule(resolved);
        }

        // Graceful stub for unknown third-party libraries so UI still renders
        if (spec.charAt(0) !== '.' && spec.indexOf('@/') !== 0) {
          console.warn('[Preview] Unresolved external package shimmed:', spec);
          return new Proxy({}, {
            get: function(_, p) {
              if (p === '__esModule') return true;
              return function() { return null; };
            }
          });
        }

        throw new Error('Cannot resolve module "' + spec + '" from "' + fromFile + '"');
      }

      function executeModule(filePath) {
        if (moduleCache[filePath]) return moduleCache[filePath].exports;
        var mod = { exports: {} };
        moduleCache[filePath] = mod;

        var rawCode = files[filePath] || '';
        // Replace Vite import.meta.env references so CommonJS transform succeeds
        var prepared = rawCode
          .replace(/import\\.meta\\.env/g, '({ VITE_API_URL: "", MODE: "development", DEV: true, PROD: false })')
          .replace(/import\\.meta/g, '({ url: "", env: { MODE: "development", DEV: true, PROD: false } })');

        var transformed = window.Babel.transform(prepared, {
          filename: filePath,
          presets: [
            ['react', { runtime: 'classic' }],
            'typescript',
            ['env', { modules: 'commonjs', targets: { esmodules: true } }]
          ],
          sourceType: 'module'
        }).code;

        var fn = new Function(
          'require',
          'module',
          'exports',
          'React',
          'ReactDOM',
          '__filename',
          'process',
          transformed
        );

        fn(
          function(spec) { return customRequire(filePath, spec); },
          mod,
          mod.exports,
          React,
          ReactDOM,
          filePath,
          { env: { NODE_ENV: 'development' } }
        );

        return mod.exports;
      }

      // Lightweight React ErrorBoundary so render crashes show a clean inline recovery card
      function PreviewErrorBoundary(props) {
        React.Component.call(this, props);
        this.state = { hasError: false, error: null, resetEpoch: 0 };
        this.handleResetAndRetry = this.handleResetAndRetry.bind(this);
      }
      PreviewErrorBoundary.prototype = Object.create(React.Component.prototype);
      PreviewErrorBoundary.prototype.constructor = PreviewErrorBoundary;
      PreviewErrorBoundary.getDerivedStateFromError = function(error) {
        return { hasError: true, error: error || new Error('Unexpected render error') };
      };
      PreviewErrorBoundary.prototype.componentDidCatch = function(error, info) {
        if (window.__reportPreviewError) {
          window.__reportPreviewError({
            message: (error && error.message) ? error.message : String(error),
            stack: (error && error.stack) ? error.stack : (info && info.componentStack ? info.componentStack : '')
          });
        }
      };
      PreviewErrorBoundary.prototype.handleResetAndRetry = function() {
        try {
          if (typeof window.__resetPreviewMockApi === 'function') {
            window.__resetPreviewMockApi();
          }
        } catch (_) {}
        this.setState(function(prev) {
          return { hasError: false, error: null, resetEpoch: prev.resetEpoch + 1 };
        });
      };
      PreviewErrorBoundary.prototype.render = function() {
        if (this.state.hasError) {
          var errMsg = (this.state.error && this.state.error.message) ? this.state.error.message : String(this.state.error || 'Unknown error');
          return React.createElement(
            'div',
            {
              style: {
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: '#090b10',
                color: '#e2e8f0',
                padding: '24px',
                fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
              }
            },
            React.createElement(
              'div',
              {
                style: {
                  maxWidth: '520px',
                  width: '100%',
                  background: '#111520',
                  border: '1px solid #7f1d1d',
                  borderRadius: '14px',
                  padding: '24px',
                  boxShadow: '0 20px 50px rgba(0,0,0,0.45)'
                }
              },
              React.createElement(
                'div',
                { style: { fontSize: '15px', fontWeight: 700, color: '#fecaca', marginBottom: '8px' } },
                'Preview Render Error'
              ),
              React.createElement(
                'p',
                { style: { fontSize: '12px', color: '#94a3b8', margin: '0 0 12px', lineHeight: 1.5 } },
                'A component threw an unexpected error while rendering in the sandbox. Reset mock data to clear any malformed local records and try again.'
              ),
              React.createElement(
                'pre',
                {
                  style: {
                    background: '#0a0c12',
                    border: '1px solid #1f2937',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    fontSize: '11px',
                    color: '#fca5a5',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    margin: '0 0 16px',
                    maxHeight: '140px',
                    overflow: 'auto'
                  }
                },
                errMsg
              ),
              React.createElement(
                'button',
                {
                  type: 'button',
                  onClick: this.handleResetAndRetry,
                  style: {
                    background: '#0891b2',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '9px 16px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }
                },
                'Reset Mock Data & Retry'
              )
            )
          );
        }
        return React.createElement(
          React.Fragment,
          { key: 'preview-epoch-' + this.state.resetEpoch },
          this.props.children
        );
      };

      function wrapWithBoundary(element) {
        return React.createElement(PreviewErrorBoundary, null, element);
      }

      // Wrap createRoot so both entry-mounted and auto-mounted roots get ErrorBoundary protection
      var origCreateRoot = ReactDOM.createRoot;
      if (origCreateRoot) {
        ReactDOM.createRoot = function(container, options) {
          didMount = true;
          var root = origCreateRoot.call(ReactDOM, container, options);
          var origRender = root.render.bind(root);
          root.render = function(children) {
            return origRender(wrapWithBoundary(children));
          };
          return root;
        };
      }

      var origLegacyRender = ReactDOM.render;
      if (origLegacyRender) {
        ReactDOM.render = function(element, container, callback) {
          didMount = true;
          return origLegacyRender.call(ReactDOM, wrapWithBoundary(element), container, callback);
        };
      }

      try {
        if (!entryPath) {
          throw new Error('No JavaScript/TypeScript entry file found to render.');
        }

        var entryExports = executeModule(entryPath);

        // If the entry file exported a component without calling createRoot itself, mount it!
        setTimeout(function() {
          try {
            var rootEl = document.getElementById('root') || document.getElementById('app') || document.getElementById('__next');
            if (!rootEl) {
              rootEl = document.createElement('div');
              rootEl.id = 'root';
              document.body.appendChild(rootEl);
            }
            if (!didMount && rootEl.childNodes.length === 0) {
              var Comp = (entryExports && (entryExports.default || entryExports.App || entryExports.Page)) || null;
              if (!Comp) {
                // Fallback: look for App.tsx / App.jsx
                var appKey = Object.keys(files).find(function(k) { return /(^|\\/)App\\.(tsx|jsx|js|ts)$/i.test(k); });
                if (appKey && appKey !== entryPath) {
                  var appExp = executeModule(appKey);
                  Comp = appExp && (appExp.default || appExp.App);
                }
              }
              if (typeof Comp === 'function') {
                didMount = true;
                var root = origCreateRoot ? origCreateRoot.call(ReactDOM, rootEl) : null;
                if (root) root.render(wrapWithBoundary(React.createElement(Comp)));
                else if (origLegacyRender) origLegacyRender.call(ReactDOM, wrapWithBoundary(React.createElement(Comp)), rootEl);
              }
            }
            window.parent.postMessage({ type: 'PREVIEW_READY' }, '*');
          } catch (mountErr) {
            showFallback(mountErr);
          }
        }, 0);
      } catch (err) {
        showFallback(err);
      }
    })();
  </script>
</body>
</html>`;

  return { html, entryFile };
}

/**
 * Render a real interactive API / Stdout tester for backend-only, CLI, or SQL projects.
 */
function buildBackendTesterHtml(params: {
  files: ProjectFile[];
  endpoints: ApiEndpointInfo[];
  targetLang: string;
  targetBackend: string;
  terminalOutput: string;
  startCmd: string;
}): string {
  const { files, endpoints, targetLang, targetBackend, terminalOutput, startCmd } = params;
  const isSql = targetLang.toLowerCase() === "sql";
  const label = isSql ? "SQL Dialect Migration Output" : (targetBackend && !targetBackend.toLowerCase().startsWith("none") ? targetBackend : targetLang.toUpperCase());

  const primaryFile =
    files.find((f) => /(application|main|app|server|index)\.(java|py|js|ts|go|rs|cs|sql)$/i.test(f.path)) ||
    files[0];

  const methodColor: Record<string, string> = {
    GET: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
    POST: "bg-blue-500/20 text-blue-300 border-blue-500/40",
    PUT: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    PATCH: "bg-purple-500/20 text-purple-300 border-purple-500/40",
    DELETE: "bg-rose-500/20 text-rose-300 border-rose-500/40",
  };

  const serializedEndpoints = escapeForInlineScriptJson(endpoints);
  const serializedFiles = escapeForInlineScriptJson(
    files.slice(0, 30).map((f) => ({ path: f.path, content: (f.content || "").slice(0, 12000) }))
  );

  const endpointRowsHtml =
    endpoints.length > 0
      ? endpoints
          .map(
            (ep, idx) => `
          <div class="border border-slate-800 bg-slate-900/80 rounded-lg overflow-hidden">
            <div class="px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-2 min-w-0">
                <span class="px-2 py-0.5 text-[10px] font-bold font-mono rounded border ${methodColor[ep.method] || "bg-slate-800 text-slate-300 border-slate-700"}">${escapeHtml(ep.method)}</span>
                <code class="text-xs font-mono text-white truncate">${escapeHtml(ep.path)}</code>
                <span class="text-[10px] font-mono text-slate-500 hidden sm:inline">${escapeHtml(ep.file)}</span>
              </div>
              <button onclick="openTester(${idx})" class="px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-medium cursor-pointer transition-colors">
                Test Endpoint
              </button>
            </div>
            <div id="tester-${idx}" class="hidden border-t border-slate-800 bg-slate-950/90 p-3 space-y-2">
              <div class="flex items-center gap-2">
                <input id="url-${idx}" value="${escapeHtml(ep.path)}" class="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500" />
                <button onclick="sendTestRequest(${idx})" class="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer">Send ${escapeHtml(ep.method)}</button>
              </div>
              ${
                ep.method === "POST" || ep.method === "PUT" || ep.method === "PATCH"
                  ? `<textarea id="body-${idx}" rows="3" placeholder='{"name": "sample"}' class="w-full bg-slate-900 border border-slate-700 rounded p-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500">{\n  "title": "Sample item"\n}</textarea>`
                  : ""
              }
              <pre id="resp-${idx}" class="hidden text-[11px] font-mono p-2.5 rounded bg-black/70 border border-slate-800 text-slate-300 overflow-x-auto max-h-40 whitespace-pre-wrap"></pre>
            </div>
          </div>`
          )
          .join("\n")
      : `<div class="p-4 rounded-lg border border-dashed border-slate-800 bg-slate-900/40 text-xs text-slate-400">
          ${
            isSql
              ? "SQL dialect migration complete. Inspect the translated schema/query statements in the Output panel below."
              : "No HTTP REST route annotations were detected in this backend target (CLI / library / batch service). Run stdout and generated entry code are shown below."
          }
        </div>`;

  const displayStdout = terminalOutput?.trim()
    ? terminalOutput.trim()
    : `Converted ${files.length} file(s) targeting ${label}.${startCmd ? `\nStart command: ${startCmd}` : ""}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Backend API & Output Tester</title>
  ${RUNTIME_ERROR_BRIDGE_SCRIPT}
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-[#090B12] text-slate-200 min-h-screen font-sans p-4">
  <div class="max-w-4xl mx-auto space-y-4">
    <!-- Top Header -->
    <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
      <div class="flex items-center gap-2.5">
        <div class="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-mono text-xs font-bold">
          ${isSql ? "SQL" : "API"}
        </div>
        <div>
          <h1 class="text-sm font-bold text-white">${escapeHtml(label)}</h1>
          <p class="text-[11px] text-slate-400">${files.length} generated file${files.length === 1 ? "" : "s"} • ${endpoints.length} detected endpoint${endpoints.length === 1 ? "" : "s"}</p>
        </div>
      </div>
      ${
        startCmd
          ? `<div class="px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] font-mono text-cyan-300 max-w-full truncate">
              $ ${escapeHtml(startCmd)}
            </div>`
          : ""
      }
    </div>

    <!-- Run Stdout Panel -->
    <div class="rounded-lg border border-slate-800 bg-[#0D111A] overflow-hidden">
      <div class="px-3 py-1.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-slate-400">
        <span>Run Output / Stdout</span>
        <span class="text-emerald-400">Captured</span>
      </div>
      <pre class="p-3 text-xs font-mono text-emerald-300/95 overflow-x-auto max-h-40 whitespace-pre-wrap leading-relaxed">${escapeHtml(displayStdout)}</pre>
    </div>

    <!-- Endpoints Tester -->
    <div class="space-y-2">
      <div class="flex items-center justify-between">
        <h2 class="text-xs font-semibold uppercase tracking-wider text-slate-400 font-mono">
          ${isSql ? "Migration Summary" : "Detected API Endpoints"}
        </h2>
        ${
          endpoints.length > 0
            ? `<span class="text-[10px] text-slate-500 font-mono">Note: requests target the active server origin</span>`
            : ""
        }
      </div>
      <div class="space-y-2">
        ${endpointRowsHtml}
      </div>
    </div>

    <!-- Primary File Quick Viewer -->
    ${
      primaryFile
        ? `<div class="rounded-lg border border-slate-800 bg-[#0D111A] overflow-hidden">
            <div class="px-3 py-1.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
              <span>ENTRY FILE PREVIEW</span>
              <select id="file-selector" onchange="selectPreviewFile(this.value)" class="bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-slate-200 text-[11px] font-mono max-w-[260px]">
                ${files
                  .slice(0, 30)
                  .map(
                    (f) =>
                      `<option value="${escapeHtml(f.path)}"${f.path === primaryFile.path ? " selected" : ""}>${escapeHtml(f.path)}</option>`
                  )
                  .join("")}
              </select>
            </div>
            <pre id="file-content-view" class="p-3 text-[11px] font-mono text-slate-300 overflow-auto max-h-64 whitespace-pre leading-relaxed">${escapeHtml((primaryFile.content || "").slice(0, 12000))}</pre>
          </div>`
        : ""
    }
  </div>

  <script>
    var endpoints = ${serializedEndpoints};
    var previewFiles = ${serializedFiles};

    function openTester(idx) {
      var el = document.getElementById('tester-' + idx);
      if (el) el.classList.toggle('hidden');
    }

    function selectPreviewFile(path) {
      var f = previewFiles.find(function(x) { return x.path === path; });
      var view = document.getElementById('file-content-view');
      if (f && view) view.textContent = f.content;
    }

    function sendTestRequest(idx) {
      var ep = endpoints[idx];
      var urlInput = document.getElementById('url-' + idx);
      var bodyInput = document.getElementById('body-' + idx);
      var respEl = document.getElementById('resp-' + idx);
      if (!ep || !urlInput || !respEl) return;

      respEl.classList.remove('hidden');
      respEl.style.color = '#94a3b8';
      respEl.textContent = 'Sending ' + ep.method + ' ' + urlInput.value + '...';

      var start = performance.now();
      var opts = { method: ep.method, headers: {} };
      if (bodyInput && bodyInput.value.trim()) {
        opts.headers['Content-Type'] = 'application/json';
        opts.body = bodyInput.value;
      }

      fetch(urlInput.value, opts)
        .then(function(res) {
          var elapsed = Math.round(performance.now() - start);
          return res.text().then(function(txt) {
            var formatted = txt;
            try { formatted = JSON.stringify(JSON.parse(txt), null, 2); } catch (_) {}
            respEl.style.color = res.ok ? '#4ade80' : '#fbbf24';
            respEl.textContent = 'HTTP ' + res.status + ' ' + res.statusText + ' (' + elapsed + 'ms)\\n' + formatted;
          });
        })
        .catch(function(err) {
          respEl.style.color = '#f87171';
          respEl.textContent = 'Request failed: ' + err.message + '\\nRun the generated backend locally to test live responses.';
        });
    }

    window.parent.postMessage({ type: 'PREVIEW_READY' }, '*');
  </script>
</body>
</html>`;
}

/**
 * Main entry point: builds a self-contained HTML preview document from converted files.
 */
export function buildPreviewDocument(options: BuildPreviewOptions): PreviewBuildResult {
  const {
    files = [],
    sourceFiles = [],
    mockSeedData: providedSeedData,
    previewMockApi: providedPreviewMockApi,
    targetLang = "typescript",
    targetFrontend = "React 18 + Tailwind CSS (Vite)",
    targetBackend = "",
    terminalOutput = "",
    startCmd = "",
  } = options;

  if (!files || files.length === 0) {
    return {
      html: "",
      mode: "empty",
      endpoints: [],
      frameworkLabel: targetFrontend || targetLang,
    };
  }

  const sanitizedFiles = sanitizeProjectFiles(files);
  const mockSeedData = providedSeedData || extractMockSeedData(sourceFiles, sanitizedFiles);
  const previewMockApi = alignPreviewMockApiWithUi(providedPreviewMockApi || {}, sanitizedFiles);
  const mode = detectPreviewMode(sanitizedFiles, targetFrontend, targetLang);
  const endpoints = extractApiEndpoints(sanitizedFiles);

  if (mode === "backend") {
    const label = targetLang.toLowerCase() === "sql"
      ? "SQL Dialect"
      : (targetBackend && !targetBackend.toLowerCase().startsWith("none") ? targetBackend : targetLang.toUpperCase());
    return {
      html: buildBackendTesterHtml({
        files: sanitizedFiles,
        endpoints,
        targetLang,
        targetBackend,
        terminalOutput,
        startCmd,
      }),
      mode: "backend",
      entryFile: sanitizedFiles[0]?.path,
      endpoints,
      frameworkLabel: label,
      mockSeedData,
      previewMockApi,
    };
  }

  // Frontend mode
  const htmlFile = findMainHtmlFile(sanitizedFiles);
  const combinedCss = collectCssContent(sanitizedFiles);
  const legacyCss = collectLegacyCssFromSources(sourceFiles, sanitizedFiles);
  const tailwindThemeScript = extractTailwindThemeScript([...(sourceFiles || []), ...sanitizedFiles]);
  const hasReactFiles = sanitizedFiles.some((f) => /\.(jsx|tsx)$/i.test(f.path));
  const hasVueFiles = sanitizedFiles.some((f) => /\.vue$/i.test(f.path));

  if (hasVueFiles && !hasReactFiles) {
    const parsed = htmlFile ? extractBodyContentFromHtml(htmlFile.content) : { title: "Vue 3 Live Preview", headExtras: "" };
    return {
      html: buildVuePreviewHtml(sanitizedFiles, combinedCss, parsed.title, parsed.headExtras, mockSeedData, previewMockApi, tailwindThemeScript, legacyCss),
      mode: "frontend",
      entryFile: sanitizedFiles.find((f) => /\.vue$/i.test(f.path))?.path,
      endpoints,
      frameworkLabel: targetFrontend || "Vue 3",
      mockSeedData,
      previewMockApi,
    };
  }

  if (hasReactFiles) {
    const { html, entryFile } = buildReactPreviewHtml(sanitizedFiles, htmlFile, combinedCss, mockSeedData, previewMockApi, tailwindThemeScript, legacyCss);
    return {
      html,
      mode: "frontend",
      entryFile,
      endpoints,
      frameworkLabel: targetFrontend || "React 18",
      mockSeedData,
      previewMockApi,
    };
  }

  if (htmlFile) {
    return {
      html: buildStaticHtmlPreview(htmlFile, sanitizedFiles, combinedCss, mockSeedData, previewMockApi, tailwindThemeScript, legacyCss),
      mode: "frontend",
      entryFile: htmlFile.path,
      endpoints,
      frameworkLabel: targetFrontend || "HTML5",
      mockSeedData,
      previewMockApi,
    };
  }

  // Fallback: JS/TS files with DOM code (no HTML or JSX)
  const syntheticHtml: ProjectFile = {
    path: "index.html",
    content: `<!DOCTYPE html><html><head><meta charset="UTF-8" /><title>Live Preview</title></head><body class="bg-white text-slate-900"><div id="root"></div><div id="app"></div></body></html>`,
  };
  const { html, entryFile } = buildReactPreviewHtml(sanitizedFiles, syntheticHtml, combinedCss, mockSeedData, previewMockApi, tailwindThemeScript, legacyCss);
  return {
    html,
    mode: "frontend",
    entryFile,
    endpoints,
    frameworkLabel: targetFrontend || "JavaScript",
    mockSeedData,
    previewMockApi,
  };
}
