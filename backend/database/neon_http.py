"""
neon_http.py — Lightweight DB-API 2.0 adapter over Neon's Serverless HTTP /sql API (port 443).
Used automatically as a fallback when outbound PostgreSQL port 5432 is blocked locally.
"""
import json
import logging
from datetime import date, datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional, Sequence, Tuple
from urllib.parse import urlparse

import requests

logger = logging.getLogger("TenderSystem.NeonHTTP")


class NeonHTTPError(Exception):
    """Raised when Neon HTTP SQL returns an error response."""


def _serialize_param(val: Any) -> Any:
    if val is None or isinstance(val, (bool, int, float, str)):
        return val
    if isinstance(val, (datetime, date)):
        return val.isoformat()
    if isinstance(val, Decimal):
        return float(val)
    if isinstance(val, (dict, list)):
        return json.dumps(val)
    return str(val)


def _convert_psycopg_sql(sql: str, has_params: bool) -> str:
    """
    Converts psycopg2-style `%s` placeholders and `%%` escapes into PostgreSQL
    `$1, $2, ...` positional parameters while preserving single-quoted literals.
    """
    out: List[str] = []
    i = 0
    n = len(sql)
    param_idx = 1
    in_single_quote = False

    while i < n:
        ch = sql[i]
        if ch == "'":
            out.append(ch)
            if in_single_quote and i + 1 < n and sql[i + 1] == "'":
                out.append("'")
                i += 2
                continue
            in_single_quote = not in_single_quote
            i += 1
            continue

        if not in_single_quote and ch == "%" and i + 1 < n:
            nxt = sql[i + 1]
            if nxt == "s" and has_params:
                out.append(f"${param_idx}")
                param_idx += 1
                i += 2
                continue
            if nxt == "%":
                out.append("%")
                i += 2
                continue

        # Even inside single quotes, psycopg2 unescapes `%%` -> `%` when params are supplied
        if in_single_quote and has_params and ch == "%" and i + 1 < n and sql[i + 1] == "%":
            out.append("%")
            i += 2
            continue

        out.append(ch)
        i += 1

    return "".join(out)


def _split_sql_statements(sql: str) -> List[str]:
    """Splits a multi-statement SQL script into individual statements."""
    statements: List[str] = []
    buf: List[str] = []
    i = 0
    n = len(sql)
    in_single = False
    in_line_comment = False
    in_block_comment = False
    dollar_tag: Optional[str] = None

    while i < n:
        ch = sql[i]

        if in_line_comment:
            buf.append(ch)
            if ch == "\n":
                in_line_comment = False
            i += 1
            continue

        if in_block_comment:
            buf.append(ch)
            if ch == "*" and i + 1 < n and sql[i + 1] == "/":
                buf.append("/")
                in_block_comment = False
                i += 2
                continue
            i += 1
            continue

        if dollar_tag is not None:
            if sql.startswith(dollar_tag, i):
                buf.append(dollar_tag)
                i += len(dollar_tag)
                dollar_tag = None
                continue
            buf.append(ch)
            i += 1
            continue

        if in_single:
            buf.append(ch)
            if ch == "'" and i + 1 < n and sql[i + 1] == "'":
                buf.append("'")
                i += 2
                continue
            if ch == "'":
                in_single = False
            i += 1
            continue

        # Line comment --
        if ch == "-" and i + 1 < n and sql[i + 1] == "-":
            buf.append("--")
            in_line_comment = True
            i += 2
            continue

        # Block comment /*
        if ch == "/" and i + 1 < n and sql[i + 1] == "*":
            buf.append("/*")
            in_block_comment = True
            i += 2
            continue

        # Dollar-quoted string $tag$...$tag$
        if ch == "$":
            end = sql.find("$", i + 1)
            if end != -1:
                tag = sql[i : end + 1]
                if len(tag) >= 2 and all(c.isalnum() or c == "_" for c in tag[1:-1]):
                    buf.append(tag)
                    dollar_tag = tag
                    i = end + 1
                    continue

        if ch == "'":
            buf.append(ch)
            in_single = True
            i += 1
            continue

        if ch == ";":
            stmt = "".join(buf).strip()
            if stmt:
                statements.append(stmt)
            buf = []
            i += 1
            continue

        buf.append(ch)
        i += 1

    tail = "".join(buf).strip()
    if tail:
        statements.append(tail)
    return statements


def _coerce_value(val: Any, data_type_id: Optional[int]) -> Any:
    """Coerces Neon JSON stringified numbers/booleans when needed."""
    if val is None:
        return None
    # Neon returns int8 (20) and numeric (1700) as strings to avoid JS precision loss
    if isinstance(val, str):
        if data_type_id in (20, 21, 23):
            try:
                return int(val)
            except ValueError:
                return val
        if data_type_id in (700, 701, 1700):
            try:
                return float(val)
            except ValueError:
                return val
        if data_type_id in (1114, 1184):
            try:
                return datetime.fromisoformat(val.replace("Z", "+00:00"))
            except ValueError:
                return val
    return val


class NeonHTTPSCursor:
    def __init__(self, conn: "NeonHTTPSConnection"):
        self._conn = conn
        self.description: Optional[Tuple[Tuple[Any, ...], ...]] = None
        self._rows: List[Tuple[Any, ...]] = []
        self._idx = 0
        self.rowcount = -1

    def _parse_result(self, payload: Dict[str, Any]):
        fields = payload.get("fields") or []
        if fields:
            self.description = tuple(
                (f["name"], f.get("dataTypeID"), None, None, None, None, None)
                for f in fields
            )
            col_names = [f["name"] for f in fields]
            col_types = [f.get("dataTypeID") for f in fields]
            raw_rows = payload.get("rows") or []
            self._rows = [
                tuple(
                    _coerce_value(r.get(name), dtype)
                    for name, dtype in zip(col_names, col_types)
                )
                for r in raw_rows
            ]
        else:
            self.description = None
            self._rows = []
        self._idx = 0
        rc = payload.get("rowCount")
        self.rowcount = int(rc) if rc is not None else len(self._rows)

    def execute(self, query: str, params: Optional[Sequence[Any]] = None):
        has_params = params is not None and len(params) > 0
        if not has_params:
            stmts = _split_sql_statements(query)
            if len(stmts) > 1:
                for stmt in stmts:
                    res = self._conn._post_sql(stmt, [])
                    self._parse_result(res)
                return
            if len(stmts) == 1:
                query = stmts[0]

        converted = _convert_psycopg_sql(query, has_params)
        serialized = [_serialize_param(p) for p in params] if has_params else []
        res = self._conn._post_sql(converted, serialized)
        self._parse_result(res)

    def executemany(self, query: str, seq_of_params: Sequence[Sequence[Any]]):
        if not seq_of_params:
            return
        converted = _convert_psycopg_sql(query, True)
        queries = [
            {"query": converted, "params": [_serialize_param(p) for p in row]}
            for row in seq_of_params
        ]
        # Send in chunks of 100 to keep HTTP payloads fast & reliable
        chunk_size = 100
        total_rc = 0
        for start in range(0, len(queries), chunk_size):
            batch = queries[start : start + chunk_size]
            results = self._conn._post_batch(batch)
            for res in results:
                rc = res.get("rowCount")
                if rc is not None:
                    total_rc += int(rc)
        self.description = None
        self._rows = []
        self._idx = 0
        self.rowcount = total_rc

    def fetchone(self) -> Optional[Tuple[Any, ...]]:
        if self._idx >= len(self._rows):
            return None
        row = self._rows[self._idx]
        self._idx += 1
        return row

    def fetchall(self) -> List[Tuple[Any, ...]]:
        rows = self._rows[self._idx :]
        self._idx = len(self._rows)
        return rows

    def fetchmany(self, size: int = 1) -> List[Tuple[Any, ...]]:
        rows = self._rows[self._idx : self._idx + size]
        self._idx += len(rows)
        return rows

    def close(self):
        pass


class NeonHTTPSConnection:
    def __init__(self, endpoint_url: str, dsn: str, session: requests.Session):
        self._endpoint_url = endpoint_url
        self._dsn = dsn
        self._session = session

    def _headers(self) -> Dict[str, str]:
        return {
            "Neon-Connection-String": self._dsn,
            "Content-Type": "application/json",
        }

    def _post_sql(self, query: str, params: List[Any]) -> Dict[str, Any]:
        # Savepoint commands are no-ops over stateless HTTP SQL; single queries are auto-committed.
        upper = query.strip().upper()
        if upper.startswith(("SAVEPOINT ", "RELEASE SAVEPOINT ", "ROLLBACK TO SAVEPOINT ")):
            return {"fields": [], "rows": [], "rowCount": 0}

        resp = self._session.post(
            self._endpoint_url,
            headers=self._headers(),
            json={"query": query, "params": params},
            timeout=30,
        )
        if resp.status_code >= 400:
            try:
                err = resp.json()
                msg = f"{err.get('message', resp.text)} {err.get('detail') or ''}".strip()
            except Exception:
                msg = resp.text
            raise NeonHTTPError(msg)
        return resp.json()

    def _post_batch(self, queries: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        resp = self._session.post(
            self._endpoint_url,
            headers=self._headers(),
            json={"queries": queries},
            timeout=60,
        )
        if resp.status_code >= 400:
            try:
                err = resp.json()
                msg = f"{err.get('message', resp.text)} {err.get('detail') or ''}".strip()
            except Exception:
                msg = resp.text
            raise NeonHTTPError(msg)
        data = resp.json()
        return data.get("results") or []

    def cursor(self) -> NeonHTTPSCursor:
        return NeonHTTPSCursor(self)

    def commit(self):
        pass

    def rollback(self):
        pass

    def close(self):
        pass


class NeonHTTPSPool:
    """Drop-in replacement for psycopg2 ThreadedConnectionPool using Neon HTTPS /sql."""

    def __init__(self, dsn: str):
        parsed = urlparse(dsn)
        host = parsed.hostname
        if not host:
            raise ValueError("Invalid Neon DATABASE_URL: missing hostname.")
        self._dsn = dsn
        self._endpoint_url = f"https://{host}/sql"
        self._session = requests.Session()
        # Verify connectivity immediately
        conn = self.getconn()
        conn.cursor().execute("SELECT 1")
        logger.info(f"Connected to Neon PostgreSQL via HTTPS (/sql) at {host}.")

    def getconn(self) -> NeonHTTPSConnection:
        return NeonHTTPSConnection(self._endpoint_url, self._dsn, self._session)

    def putconn(self, conn: NeonHTTPSConnection):
        pass

    def closeall(self):
        self._session.close()
