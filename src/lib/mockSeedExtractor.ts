import { ProjectFile } from "../types";

export type PreviewMockApiMap = Record<string, any>;

export interface MockSeedData {
  collections: Record<string, Record<string, any>[]>;
  overview: Record<string, any>;
  sourceSummary: string[];
  signature: string;
}

/**
 * Normalize a Gemini-generated `previewMockApi` JSON map so every key uses
 * `"METHOD /api/..."` format with no trailing slash or query string.
 */
export function normalizePreviewMockApiMap(raw: unknown): PreviewMockApiMap {
  const result: PreviewMockApiMap = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return result;
  }

  for (const [rawKey, value] of Object.entries(raw as Record<string, unknown>)) {
    const trimmed = String(rawKey || "").trim();
    if (!trimmed) continue;

    let method = "GET";
    let routePath = trimmed;

    const methodMatch = trimmed.match(/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(.+)$/i);
    if (methodMatch) {
      method = methodMatch[1].toUpperCase();
      routePath = methodMatch[2].trim();
    }

    // Strip origin if Gemini included http://localhost:8080/api/...
    routePath = routePath.replace(/^https?:\/\/[^/]+/i, "");
    // Strip query string and hash
    routePath = routePath.split("#")[0].split("?")[0].trim();
    if (!routePath.startsWith("/")) {
      routePath = "/" + routePath;
    }
    if (/^\/api\/?$/i.test(routePath)) {
      routePath = "/api";
    } else if (!/^\/api\//i.test(routePath)) {
      routePath = "/api" + routePath;
    }
    routePath = routePath.replace(/\/+$/, "") || "/api";

    // Skip undefined values so JSON serialization stays valid
    if (value === undefined) continue;

    let normalizedValue = value;

    // Ensure collection GET routes return top-level JSON arrays rather than wrapped objects
    if (method === "GET" && normalizedValue && typeof normalizedValue === "object" && !Array.isArray(normalizedValue)) {
      const lowerPath = routePath.toLowerCase();
      const segs = lowerPath.split("/").filter(Boolean);
      const lastSeg = segs[segs.length - 1] || "";
      const isObjectEndpoint =
        lowerPath === "/api" ||
        lowerPath === "/api/status" ||
        lowerPath === "/api/health" ||
        lowerPath === "/api/overview" ||
        lowerPath === "/api/dashboard" ||
        /^(?:status|health|overview|dashboard|summary|stats|metrics|settings|config|profile|session|auth|login|me|current)$/.test(lastSeg) ||
        /^\d+$/.test(lastSeg) ||
        /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(lastSeg) ||
        /^[:{]/.test(lastSeg);

      if (!isObjectEndpoint) {
        const obj = normalizedValue as Record<string, any>;
        const wrapperKeys = [lastSeg, "content", "data", "items", "results", "records", "list", "rows"];
        for (const wk of wrapperKeys) {
          if (wk && Array.isArray(obj[wk])) {
            normalizedValue = obj[wk];
            break;
          }
        }
      }
    }

    result[`${method} ${routePath}`] = normalizedValue;
  }

  return result;
}

/**
 * Produce a deterministic signature for a project's mock API map + SQL/Java seed
 * so switching projects always re-seeds localStorage cleanly.
 */
export function computeMockStoreSignature(
  mockSeedData?: MockSeedData | null,
  previewMockApi?: PreviewMockApiMap | null
): string {
  const seedSig = String(mockSeedData?.signature || "");
  const routeKeys = previewMockApi && typeof previewMockApi === "object"
    ? Object.keys(previewMockApi)
        .sort()
        .map((k) => {
          const val = previewMockApi[k];
          const shape = Array.isArray(val) ? `arr:${val.length}` : val && typeof val === "object" ? `obj:${Object.keys(val).length}` : typeof val;
          return `${k}=${shape}`;
        })
        .join("|")
    : "";
  return `${seedSig}##${routeKeys}` || "empty";
}

interface SqlColumn {
  name: string;
  type: string;
}

interface SqlTableSchema {
  rawName: string;
  collectionKey: string;
  columns: SqlColumn[];
}

function toCamelCase(name: string): string {
  return name.replace(/_([a-zA-Z0-9])/g, (_, ch) => ch.toUpperCase());
}

function toPluralKey(rawName: string): string {
  let clean = rawName
    .trim()
    .replace(/[`"'[\]]/g, "")
    .split(".")
    .pop() || rawName;
  clean = clean
    .replace(/^(?:tbl_|tb_|t_|app_|mst_)/i, "")
    .replace(/[^a-zA-Z0-9_]/g, "")
    .toLowerCase();

  if (!clean) return "items";

  // Already looks plural
  if (clean.endsWith("ies") || clean.endsWith("ses") || clean.endsWith("xes") || clean.endsWith("ches") || clean.endsWith("shes")) {
    return clean;
  }
  if (clean.endsWith("s") && !clean.endsWith("ss") && !clean.endsWith("us") && !clean.endsWith("is")) {
    return clean;
  }
  if (/[^aeiou]y$/i.test(clean)) {
    return clean.slice(0, -1) + "ies";
  }
  if (/(?:s|ss|sh|ch|x|z)$/i.test(clean)) {
    return clean + "es";
  }
  return clean + "s";
}

function toSingular(pluralOrSingular: string): string {
  const s = pluralOrSingular.toLowerCase();
  if (s.endsWith("ies") && s.length > 3) return s.slice(0, -3) + "y";
  if (s.endsWith("es") && /(?:ss|sh|ch|x|z)es$/.test(s)) return s.slice(0, -2);
  if (s.endsWith("s") && s.length > 1) return s.slice(0, -1);
  return s;
}

function capitalize(str: string): string {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Strip SQL comments while respecting single- and double-quoted string literals.
 */
function stripSqlComments(sql: string): string {
  let out = "";
  let inSingle = false;
  let inDouble = false;
  let i = 0;

  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (inSingle) {
      out += ch;
      if (ch === "\\" && next) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === "'" && next === "'") {
        out += next;
        i += 2;
        continue;
      }
      if (ch === "'") inSingle = false;
      i++;
      continue;
    }

    if (inDouble) {
      out += ch;
      if (ch === "\\" && next) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '"') inDouble = false;
      i++;
      continue;
    }

    if (ch === "-" && next === "-") {
      while (i < sql.length && sql[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < sql.length && !(sql[i] === "*" && sql[i + 1] === "/")) i++;
      i += 2;
      continue;
    }
    if (ch === "#") {
      while (i < sql.length && sql[i] !== "\n") i++;
      continue;
    }

    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;

    out += ch;
    i++;
  }

  return out;
}

/**
 * Split a comma-separated SQL list respecting parentheses and string literals.
 */
function splitSqlTopLevel(input: string, delimiter = ","): string[] {
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inSingle) {
      current += ch;
      if (ch === "\\" && next) {
        current += next;
        i++;
        continue;
      }
      if (ch === "'" && next === "'") {
        current += next;
        i++;
        continue;
      }
      if (ch === "'") inSingle = false;
      continue;
    }

    if (inDouble) {
      current += ch;
      if (ch === "\\" && next) {
        current += next;
        i++;
        continue;
      }
      if (ch === '"') inDouble = false;
      continue;
    }

    if (ch === "'") {
      inSingle = true;
      current += ch;
    } else if (ch === '"') {
      inDouble = true;
      current += ch;
    } else if (ch === "(") {
      depth++;
      current += ch;
    } else if (ch === ")") {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if (ch === delimiter && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }

  if (current.trim()) parts.push(current.trim());
  return parts;
}

function extractBalancedParens(text: string, openIdx: number): { content: string; endIdx: number } | null {
  if (text[openIdx] !== "(") return null;
  let depth = 0;
  let inSingle = false;
  let inDouble = false;

  for (let i = openIdx; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inSingle) {
      if (ch === "\\" && next) {
        i++;
        continue;
      }
      if (ch === "'" && next === "'") {
        i++;
        continue;
      }
      if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === "\\" && next) {
        i++;
        continue;
      }
      if (ch === '"') inDouble = false;
      continue;
    }

    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === "(") depth++;
    else if (ch === ")") {
      depth--;
      if (depth === 0) {
        return { content: text.slice(openIdx + 1, i), endIdx: i };
      }
    }
  }
  return null;
}

function parseSqlLiteral(raw: string): any {
  const trimmed = raw.trim();
  if (!trimmed || /^null$/i.test(trimmed)) return null;
  if (/^true$/i.test(trimmed)) return true;
  if (/^false$/i.test(trimmed)) return false;
  if (/^(?:now\(\)|current_timestamp|current_date|sysdate)/i.test(trimmed)) {
    return new Date().toISOString();
  }
  if (/^'[\s\S]*'$/.test(trimmed)) {
    return trimmed
      .slice(1, -1)
      .replace(/''/g, "'")
      .replace(/\\'/g, "'")
      .replace(/\\"/g, '"')
      .replace(/\\n/g, "\n");
  }
  if (/^"[\s\S]*"$/.test(trimmed)) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"');
  }
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }
  return trimmed;
}

const SQL_CONSTRAINTS = /^(?:primary|foreign|unique|constraint|key|index|check|fulltext|spatial)\b/i;

function parseCreateTableStatements(sql: string, tableMap: Map<string, SqlTableSchema>) {
  const regex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([`"'[\]a-zA-Z0-9_.]+)\s*\(/gi;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(sql)) !== null) {
    const rawTable = match[1];
    const openIdx = match.index + match[0].length - 1;
    const block = extractBalancedParens(sql, openIdx);
    if (!block) continue;

    const colDefs = splitSqlTopLevel(block.content, ",");
    const columns: SqlColumn[] = [];

    for (const def of colDefs) {
      const cleanDef = def.trim();
      if (!cleanDef || SQL_CONSTRAINTS.test(cleanDef)) continue;
      const colMatch = cleanDef.match(/^[`"'\[]?([a-zA-Z_][a-zA-Z0-9_]*)[`"'\]]?\s+([a-zA-Z]+(?:\s*\([^)]*\))?)/);
      if (colMatch) {
        columns.push({ name: colMatch[1], type: colMatch[2].toUpperCase() });
      }
    }

    const collectionKey = toPluralKey(rawTable);
    if (columns.length > 0 && !tableMap.has(collectionKey)) {
      tableMap.set(collectionKey, {
        rawName: rawTable.replace(/[`"'[\]]/g, ""),
        collectionKey,
        columns,
      });
    }
  }
}

function parseInsertStatements(
  sql: string,
  tableMap: Map<string, SqlTableSchema>,
  collections: Record<string, Record<string, any>[]>,
  sourceSummary: string[]
) {
  const regex = /INSERT\s+(?:OR\s+\w+\s+|IGNORE\s+)?INTO\s+([`"'[\]a-zA-Z0-9_.]+)\s*(?:\(([^)]*)\))?\s*VALUES\s*/gi;
  let match: RegExpExecArray | null;
  let totalInserted = 0;

  while ((match = regex.exec(sql)) !== null) {
    const rawTable = match[1];
    const explicitColsRaw = match[2];
    const collectionKey = toPluralKey(rawTable);
    const schema = tableMap.get(collectionKey);

    let colNames: string[] = [];
    if (explicitColsRaw) {
      colNames = splitSqlTopLevel(explicitColsRaw, ",").map((c) =>
        c.replace(/[`"'[\]]/g, "").trim()
      );
    } else if (schema) {
      colNames = schema.columns.map((c) => c.name);
    }

    // Parse one or more value tuples following VALUES until `;`
    let pos = match.index + match[0].length;
    if (!collections[collectionKey]) {
      collections[collectionKey] = [];
    }
    const targetList = collections[collectionKey];

    while (pos < sql.length) {
      while (pos < sql.length && /\s|,/.test(sql[pos])) pos++;
      if (pos >= sql.length || sql[pos] === ";") break;
      if (sql[pos] !== "(") break;

      const tuple = extractBalancedParens(sql, pos);
      if (!tuple) break;
      pos = tuple.endIdx + 1;

      const rawValues = splitSqlTopLevel(tuple.content, ",");
      const record: Record<string, any> = {};

      for (let i = 0; i < rawValues.length; i++) {
        const val = parseSqlLiteral(rawValues[i]);
        const colName = colNames[i] || `field${i + 1}`;
        const camelName = toCamelCase(colName);
        record[camelName] = val;
        if (camelName !== colName) {
          record[colName] = val;
        }
      }

      // Ensure every row has a reliable id field
      if (record.id === undefined || record.id === null) {
        const singular = toSingular(collectionKey);
        const candidateId =
          record[`${singular}Id`] ??
          record[`${singular}_id`] ??
          record.rollNo ??
          record.roll_no ??
          record.code ??
          targetList.length + 1;
        record.id = candidateId;
      }

      targetList.push(record);
      totalInserted++;
    }
  }

  if (totalInserted > 0) {
    sourceSummary.push(`Parsed ${totalInserted} row(s) from SQL INSERT statements`);
  }
}

const SAMPLE_NAMES = ["Alex Morgan", "Sam Taylor", "Jordan Lee", "Casey Kim", "Riley Brooks"];
const SAMPLE_CODES = ["CODE-101", "CODE-202", "CODE-303", "CODE-404"];

function guessSampleValue(colName: string, colType: string, idx: number, collectionKey: string): any {
  const lowerName = colName.toLowerCase();
  const lowerType = colType.toLowerCase();
  const singular = toSingular(collectionKey);

  if (lowerName === "id" || lowerName === `${singular}_id` || lowerName === `${singular}id`) {
    return idx + 1;
  }
  if (/email/.test(lowerName)) {
    const first = SAMPLE_NAMES[idx % SAMPLE_NAMES.length].split(" ")[0].toLowerCase();
    return `${first}@example.com`;
  }
  if (/phone|mobile|contact/.test(lowerName)) {
    return `+1-555-010${idx + 1}`;
  }
  if (/(?:^code$|_code$|code$)/.test(lowerName)) {
    return SAMPLE_CODES[idx % SAMPLE_CODES.length];
  }
  if (/title|label/.test(lowerName)) {
    return `${capitalize(singular)} ${idx + 1}`;
  }
  if (/description|summary|notes?|body|content/.test(lowerName)) {
    return `Sample ${singular} entry ${idx + 1}`;
  }
  if (/category|group|type|kind|department|dept/.test(lowerName)) {
    return ["General", "Primary", "Secondary"][idx % 3];
  }
  if (/name|author|owner|assignee|full_?name/.test(lowerName)) {
    return SAMPLE_NAMES[idx % SAMPLE_NAMES.length];
  }
  if (/tier|plan/.test(lowerName)) {
    return ["Enterprise", "Pro", "Standard"][idx % 3];
  }
  if (/status|state/.test(lowerName)) {
    return ["Active", "Completed", "Active"][idx % 3];
  }
  if (/semester|term/.test(lowerName)) {
    return `Semester ${(idx % 4) + 1}`;
  }
  if (/date|time|created|updated|timestamp/.test(lowerName) || /date|time/.test(lowerType)) {
    return new Date(Date.now() - idx * 86400000).toISOString();
  }
  if (/bool/.test(lowerType) || /^(?:is|has|active|enabled)/.test(lowerName)) {
    return true;
  }
  if (/mark|score|percent/.test(lowerName)) {
    return [92, 84, 78, 88][idx % 4];
  }
  if (/gpa|cgpa/.test(lowerName)) {
    return [3.9, 3.6, 3.4, 3.8][idx % 4];
  }
  if (/credit|hour|year|semester_num/.test(lowerName)) {
    return [4, 3, 4, 2][idx % 4];
  }
  if (/balance|revenue|spend|amount|price|salary|fee|total|cost/.test(lowerName)) {
    return [12500, 8400, 5600, 9200][idx % 4];
  }
  if (/int|long|num|dec|float|double|bigdecimal|short|byte/.test(lowerType)) {
    if (lowerName.endsWith("id") || lowerName.endsWith("_id")) {
      return (idx % 3) + 1;
    }
    return (idx + 1) * 10;
  }
  return `${capitalize(singular)} ${toCamelCase(colName)} ${idx + 1}`;
}

function synthesizeRowsFromColumns(
  collectionKey: string,
  columns: SqlColumn[],
  rowCount = 3
): Record<string, any>[] {
  const rows: Record<string, any>[] = [];
  for (let i = 0; i < rowCount; i++) {
    const rec: Record<string, any> = {};
    for (const col of columns) {
      const camel = toCamelCase(col.name);
      const val = guessSampleValue(col.name, col.type, i, collectionKey);
      rec[camel] = val;
      if (camel !== col.name) rec[col.name] = val;
    }
    if (rec.id === undefined || rec.id === null) {
      rec.id = i + 1;
    }
    rows.push(rec);
  }
  return rows;
}

const IGNORED_JAVA_CLASS_SUFFIXES = /(?:Controller|RestController|Service|ServiceImpl|Repository|Repo|Dao|DAO|Config|Configuration|Application|Main|App|Exception|Handler|Filter|Interceptor|Util|Utils|Helper|Servlet|Test|Tests|Mapper|Factory|Client|Security)$/i;

function parseJavaModels(
  files: ProjectFile[],
  collections: Record<string, Record<string, any>[]>,
  sourceSummary: string[]
) {
  let modelCount = 0;
  const javaFiles = files.filter((f) => /\.(java|kt)$/i.test(f.path));

  for (const file of javaFiles) {
    const content = file.content || "";
    const isLikelyModel =
      /@(?:Entity|Table|Document)\b/.test(content) ||
      /(?:^|\/)(?:model|models|entity|entities|dto|dtos|domain|pojo|pojos|bean|beans)\//i.test(file.path);

    const classMatch = content.match(/\b(?:public\s+)?(?:data\s+)?class\s+([A-Z][A-Za-z0-9_]*)/);
    if (!classMatch) continue;
    const className = classMatch[1];

    if (IGNORED_JAVA_CLASS_SUFFIXES.test(className)) continue;

    // Extract fields
    const fieldRegex = /\b(?:private|protected|public)?\s*(?:final\s+)?([A-Za-z0-9_<>,.\s?]+?)\s+([a-z][a-zA-Z0-9_]*)\s*(?:=|;)/g;
    const fields: SqlColumn[] = [];
    const seenFields = new Set<string>();
    let fm: RegExpExecArray | null;

    while ((fm = fieldRegex.exec(content)) !== null) {
      const fType = fm[1].trim();
      const fName = fm[2].trim();
      if (
        /^(?:return|new|throw|package|import|static|serialVersionUID|LOGGER|log)$/i.test(fName) ||
        /^(?:return|new|throw|static|class|void|package|import)$/i.test(fType) ||
        seenFields.has(fName)
      ) {
        continue;
      }
      if (!/^(?:String|Integer|int|Long|long|Double|double|Float|float|BigDecimal|Boolean|boolean|LocalDate|LocalDateTime|Date|Instant|UUID|Short|short|Byte|byte|Object)$/.test(fType)) {
        continue;
      }
      seenFields.add(fName);
      fields.push({ name: fName, type: fType });
    }

    if (!isLikelyModel && fields.length < 2) continue;
    if (fields.length === 0) continue;

    const cleanEntity = className.replace(/(?:Entity|Model|Dto|DTO|Vo|VO|Bean)$/, "") || className;
    const collectionKey = toPluralKey(cleanEntity);

    if (!collections[collectionKey] || collections[collectionKey].length === 0) {
      collections[collectionKey] = synthesizeRowsFromColumns(collectionKey, fields, 3);
      modelCount++;
    }
  }

  // Also discover entity names from DAO / Controller filenames if nothing was seeded for them
  for (const file of javaFiles) {
    const baseName = file.path.replace(/^.*[\\/]/, "").replace(/\.(java|kt)$/i, "");
    const daoOrCtrl = baseName.match(/^([A-Z][a-zA-Z0-9]+?)(?:Dao|DAO|Repository|Repo|Controller|RestController|Service|Servlet)$/);
    if (daoOrCtrl) {
      const entity = daoOrCtrl[1];
      if (/^(?:Auth|Login|Logout|Home|Index|Health|Status|Overview|Dashboard|Admin|Main|App|Api|Base|Abstract|Error|File|Upload)$/.test(entity)) {
        continue;
      }
      const key = toPluralKey(entity);
      if (!collections[key] || collections[key].length === 0) {
        collections[key] = synthesizeRowsFromColumns(
          key,
          [
            { name: "id", type: "BIGINT" },
            { name: "name", type: "VARCHAR" },
            { name: "email", type: "VARCHAR" },
            { name: "status", type: "VARCHAR" },
            { name: "createdAt", type: "TIMESTAMP" },
          ],
          3
        );
        modelCount++;
      }
    }
  }

  if (modelCount > 0) {
    sourceSummary.push(`Synthesized ${modelCount} collection(s) from Java model/DAO definitions`);
  }
}

export function buildOverviewFromCollections(collections: Record<string, Record<string, any>[]>): Record<string, any> {
  const overview: Record<string, any> = {
    status: "connected",
    online: true,
    node: "Sandbox Preview",
    activeSessions: 1,
    totalRecords: 0,
    timestamp: new Date().toISOString(),
  };

  let totalRecords = 0;
  for (const key of Object.keys(collections)) {
    const arr = Array.isArray(collections[key]) ? collections[key] : [];
    const count = arr.length;
    const capKey = capitalize(key);
    const singularCap = capitalize(toSingular(key));

    totalRecords += count;
    overview[key] = count;
    overview[`total${capKey}`] = count;
    overview[`${toSingular(key)}Count`] = count;
    overview[`total${singularCap}Count`] = count;
  }

  overview.totalRecords = totalRecords;
  return overview;
}

/**
 * Deduplicate records inside a collection by `id` (or normalized JSON string if no `id`).
 */
export function dedupeRecords<T = Record<string, any>>(rows: T[]): T[] {
  if (!Array.isArray(rows)) return [];
  const seen = new Set<string>();
  const result: T[] = [];
  for (const row of rows) {
    let key: string;
    if (row && typeof row === "object" && !Array.isArray(row)) {
      const rec = row as Record<string, any>;
      if (rec.id !== undefined && rec.id !== null && rec.id !== "") {
        key = `id:${String(rec.id)}`;
      } else {
        try {
          key = `json:${JSON.stringify(rec)}`;
        } catch {
          key = `ref:${result.length}`;
        }
      }
    } else {
      try {
        key = `val:${JSON.stringify(row)}`;
      } catch {
        key = `val:${String(row)}`;
      }
    }
    if (!seen.has(key)) {
      seen.add(key);
      result.push(row);
    }
  }
  return result;
}

/**
 * Inspects uploaded SQL files (`CREATE TABLE` / `INSERT INTO`) and Java models/DAOs
 * (plus any translated files as a secondary hint) to build a realistic `mockSeedData`
 * payload tailored to the user's actual project domain.
 */
export function extractMockSeedData(
  sourceFiles: ProjectFile[] = [],
  translatedFiles: ProjectFile[] = []
): MockSeedData {
  const collections: Record<string, Record<string, any>[]> = {};
  const tableMap = new Map<string, SqlTableSchema>();
  const sourceSummary: string[] = [];

  const allFiles = [...(sourceFiles || []), ...(translatedFiles || [])];

  // Deduplicate SQL files by normalized content (and path) so copied SQL files aren't parsed twice
  const seenSqlHashes = new Set<string>();
  const sqlFiles: ProjectFile[] = [];
  for (const f of allFiles) {
    if (!/\.sql$/i.test(f.path)) continue;
    const normalizedContent = (f.content || "").replace(/\s+/g, " ").trim();
    if (!normalizedContent) continue;
    if (seenSqlHashes.has(normalizedContent)) continue;
    seenSqlHashes.add(normalizedContent);
    sqlFiles.push(f);
  }

  // 1. Parse all SQL CREATE TABLE schemas first
  for (const sf of sqlFiles) {
    const cleaned = stripSqlComments(sf.content || "");
    parseCreateTableStatements(cleaned, tableMap);
  }

  // 2. Parse all SQL INSERT INTO records using discovered schemas
  for (const sf of sqlFiles) {
    const cleaned = stripSqlComments(sf.content || "");
    parseInsertStatements(cleaned, tableMap, collections, sourceSummary);
  }

  // 3. Deduplicate parsed INSERT records by id/content
  for (const key of Object.keys(collections)) {
    collections[key] = dedupeRecords(collections[key]);
  }

  // 4. For any SQL table that had CREATE TABLE with no INSERT rows, synthesize realistic rows
  for (const [collectionKey, schema] of tableMap.entries()) {
    if (!collections[collectionKey] || collections[collectionKey].length === 0) {
      collections[collectionKey] = synthesizeRowsFromColumns(collectionKey, schema.columns, 3);
      sourceSummary.push(`Synthesized 3 sample rows for SQL table '${schema.rawName}'`);
    }
  }

  // 5. Parse Java/Kotlin models, entities, DTOs, and DAOs
  parseJavaModels(allFiles, collections, sourceSummary);

  // Final dedupe pass across all collections
  for (const key of Object.keys(collections)) {
    collections[key] = dedupeRecords(collections[key]);
  }

  // No hardcoded entity fallback: projects without SQL tables or Java models start cleanly with {}
  if (Object.keys(collections).length === 0) {
    sourceSummary.push("No SQL/Java entities detected; relying on generated previewMockApi routes and safe fallbacks");
  }

  const overview = buildOverviewFromCollections(collections);
  const signature = Object.keys(collections)
    .sort()
    .map((k) => `${k}:${collections[k].length}`)
    .join("|");

  return {
    collections,
    overview,
    sourceSummary,
    signature,
  };
}
