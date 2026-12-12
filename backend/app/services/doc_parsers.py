import csv
import re
from pathlib import Path

from docx import Document as DocxDocument
from docx.oxml.ns import qn
from docx.table import Table
from docx.text.paragraph import Paragraph
from openpyxl import load_workbook
from pypdf import PdfReader

SUPPORTED = {".pdf": "pdf", ".docx": "docx", ".xlsx": "xlsx", ".csv": "csv", ".txt": "txt", ".md": "md"}
OUTPUT_EXT = {"pdf": ".docx", "docx": ".docx", "xlsx": ".xlsx", "csv": ".csv", "txt": ".txt", "md": ".md"}
CELL_SEP = " | "            # how table/spreadsheet cells are shown to the AI
MAX_BLOCK_CHARS = 1_500     # very long paragraphs (common in PDFs) are cut into pieces


def kind_for(filename: str) -> str | None:
    return SUPPORTED.get(Path(filename).suffix.lower())


def _make_blocks(items: list[tuple[str, str | None, dict]]) -> list[dict]:
    """(text, label, location) → blocks B1, B2, … (empty texts skipped)."""
    blocks = []
    for text, label, loc in items:
        text = text.strip()
        if text:
            blocks.append({"id": f"B{len(blocks) + 1}", "text": text, "label": label, "loc": loc})
    return blocks


def _paragraphs(text: str) -> list[str]:
    parts = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    result = []
    for part in parts:
        if len(part) <= MAX_BLOCK_CHARS:
            result.append(part)
            continue
        chunk = ""
        for line in part.splitlines():
            if chunk and len(chunk) + len(line) > MAX_BLOCK_CHARS:
                result.append(chunk.strip())
                chunk = ""
            chunk += line + "\n"
        if chunk.strip():
            result.append(chunk.strip())
    return result


def _row_text(values) -> str:
    cells = ["" if v is None else str(v).strip() for v in values]
    while cells and cells[-1] == "":
        cells.pop()
    return CELL_SEP.join(cells)


def _has_content(row_text: str) -> bool:
    return bool(row_text.replace("|", "").strip())


# ---------- Word ----------

def docx_units(doc) -> list[tuple[str, object]]:
    """Paragraphs and table rows in document order. The writer uses the SAME function,
    so a block's position (index in this list) points to the same place when saving."""
    units: list[tuple[str, object]] = []
    for child in doc.element.body.iterchildren():
        if child.tag == qn("w:p"):
            units.append(("p", Paragraph(child, doc)))
        elif child.tag == qn("w:tbl"):
            units.extend(("row", row) for row in Table(child, doc).rows)
    return units


def _paragraph_label(paragraph) -> str | None:
    style = getattr(paragraph, "style", None)
    name = getattr(style, "name", "") or ""
    return name if name.lower().startswith(("heading", "title", "list")) else None


def _parse_docx(path: Path) -> list[dict]:
    doc = DocxDocument(str(path))
    items = []
    for index, (kind, obj) in enumerate(docx_units(doc)):
        if kind == "p":
            items.append((obj.text, _paragraph_label(obj), {"unit": index}))
        else:
            text = CELL_SEP.join(cell.text.strip() for cell in obj.cells)
            if _has_content(text):
                items.append((text, "table row", {"unit": index}))
    return _make_blocks(items)


# ---------- Excel / CSV ----------

def _parse_xlsx(path: Path) -> list[dict]:
    wb = load_workbook(str(path), data_only=True, read_only=True)   # data_only = show values, not formulas
    items = []
    try:
        for ws in wb.worksheets:
            for row_number, values in enumerate(ws.iter_rows(min_row=1, values_only=True), start=1):
                text = _row_text(values)
                if _has_content(text):
                    items.append((text, f"{ws.title}, row {row_number}", {"sheet": ws.title, "row": row_number}))
    finally:
        wb.close()
    return _make_blocks(items)


def _parse_csv(path: Path) -> list[dict]:
    with open(path, newline="", encoding="utf-8-sig", errors="replace") as f:
        rows = list(csv.reader(f))
    items = []
    for row_number, row in enumerate(rows, start=1):
        text = _row_text(row)
        if _has_content(text):
            items.append((text, f"row {row_number}", {"row": row_number}))
    return _make_blocks(items)


# ---------- Text / PDF ----------

def _parse_text(path: Path) -> list[dict]:
    text = path.read_text(encoding="utf-8", errors="replace")
    return _make_blocks([(p, None, {}) for p in _paragraphs(text)])


def _parse_pdf(path: Path) -> list[dict]:
    reader = PdfReader(str(path))
    items = []
    for page_number, page in enumerate(reader.pages, start=1):
        for paragraph in _paragraphs(page.extract_text() or ""):
            items.append((paragraph, f"page {page_number}", {"page": page_number}))
    if not items:
        raise ValueError("No text found in this PDF. It may be a scanned image — OCR is not supported.")
    return _make_blocks(items)


def parse(path: Path, kind: str) -> list[dict]:
    if kind == "docx":
        return _parse_docx(path)
    if kind == "xlsx":
        return _parse_xlsx(path)
    if kind == "csv":
        return _parse_csv(path)
    if kind == "pdf":
        return _parse_pdf(path)
    return _parse_text(path)        # txt, md
