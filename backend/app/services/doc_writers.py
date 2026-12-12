import copy
import csv
from pathlib import Path

from docx import Document as DocxDocument
from docx.table import _Row
from docx.text.paragraph import Paragraph
from openpyxl import load_workbook

from .doc_parsers import CELL_SEP, OUTPUT_EXT, docx_units


def _split_cells(text: str) -> list[str]:
    return [cell.strip() for cell in text.split(CELL_SEP.strip())]


def _group(changes: list[dict]) -> dict[str, list[dict]]:
    by_block: dict[str, list[dict]] = {}
    for change in changes:
        by_block.setdefault(change["block"], []).append(change)
    return by_block


def apply_to_texts(blocks: list[dict], changes: list[dict]) -> list[str]:
    """Simple formats: produce the new list of block texts."""
    by_block = _group(changes)
    result = []
    for block in blocks:
        ops = by_block.get(block["id"], [])
        if not any(op["op"] == "delete" for op in ops):
            replaced = next((op["new_text"] for op in ops if op["op"] == "replace"), None)
            result.append(replaced if replaced is not None else block["text"])
        result.extend(op["new_text"] for op in ops if op["op"] == "insert_after")
    return result


# ---------- Word ----------

def _set_paragraph_text(paragraph, text: str) -> None:
    runs = paragraph.runs
    if runs:
        runs[0].text = text               # keep the first run's formatting (bold, font, …)
        for run in runs[1:]:
            run.text = ""
    else:
        paragraph.add_run(text)


def _set_row_text(row, text: str) -> None:
    values = _split_cells(text)
    for index, cell in enumerate(row.cells):
        if index < len(values):
            cell.text = values[index]


def _set_unit(kind: str, obj, text: str) -> None:
    if kind == "p":
        _set_paragraph_text(obj, text)
    else:
        _set_row_text(obj, text)


def _element(kind: str, obj):
    return obj._p if kind == "p" else obj._tr


def _write_docx(blocks: list[dict], original: Path, changes: list[dict], out: Path) -> None:
    doc = DocxDocument(str(original))
    units = docx_units(doc)
    unit_of = {b["id"]: units[b["loc"]["unit"]] for b in blocks}
    by_block = _group(changes)

    # 1. replace + insert (inserted copies take the style of the block they follow)
    for block_id, ops in by_block.items():
        kind, obj = unit_of[block_id]
        for op in ops:
            if op["op"] == "replace":
                _set_unit(kind, obj, op["new_text"])
        inserts = [op["new_text"] for op in ops if op["op"] == "insert_after"]
        for text in reversed(inserts):           # each goes right after the block → add in reverse
            new_element = copy.deepcopy(_element(kind, obj))
            _element(kind, obj).addnext(new_element)
            new_obj = Paragraph(new_element, obj._parent) if kind == "p" else _Row(new_element, obj._parent)
            _set_unit(kind, new_obj, text)

    # 2. delete last
    for block_id, ops in by_block.items():
        if any(op["op"] == "delete" for op in ops):
            kind, obj = unit_of[block_id]
            element = _element(kind, obj)
            parent = element.getparent()
            if parent is not None:
                parent.remove(element)

    doc.save(str(out))


# ---------- Excel ----------

def _cell_value(text: str):
    if text == "":
        return None
    for convert in (int, float):
        try:
            return convert(text)
        except ValueError:
            pass
    return text


def _set_xlsx_row(ws, row: int, text: str) -> None:
    for column, value in enumerate(_split_cells(text), start=1):
        ws.cell(row=row, column=column, value=_cell_value(value))


def _write_xlsx(blocks: list[dict], original: Path, changes: list[dict], out: Path) -> None:
    wb = load_workbook(str(original))          # normal mode keeps formulas and styles
    location = {b["id"]: b["loc"] for b in blocks}
    per_sheet: dict[str, dict[int, list[dict]]] = {}
    for change in changes:
        loc = location[change["block"]]
        per_sheet.setdefault(loc["sheet"], {}).setdefault(loc["row"], []).append(change)

    for sheet, rows in per_sheet.items():
        ws = wb[sheet]
        for row in sorted(rows, reverse=True):  # bottom → top, so row numbers above stay valid
            ops = rows[row]
            for op in ops:
                if op["op"] == "replace":
                    _set_xlsx_row(ws, row, op["new_text"])
            inserts = [op["new_text"] for op in ops if op["op"] == "insert_after"]
            if inserts:
                ws.insert_rows(row + 1, amount=len(inserts))
                for offset, text in enumerate(inserts, start=1):
                    _set_xlsx_row(ws, row + offset, text)
            if any(op["op"] == "delete" for op in ops):
                ws.delete_rows(row)
    wb.save(str(out))


# ---------- CSV / PDF / text ----------

def _write_csv(blocks: list[dict], changes: list[dict], out: Path) -> None:
    with open(out, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        for text in apply_to_texts(blocks, changes):
            writer.writerow(_split_cells(text))


def _write_new_docx(blocks: list[dict], changes: list[dict], out: Path) -> None:
    doc = DocxDocument()
    for text in apply_to_texts(blocks, changes):
        doc.add_paragraph(text)
    doc.save(str(out))


def write_output(meta: dict, original: Path, changes: list[dict], out_dir: Path) -> Path:
    kind = meta["kind"]
    stem = Path(meta["filename"]).stem
    out = out_dir / f"{stem}_updated{OUTPUT_EXT[kind]}"
    blocks = meta["blocks"]

    if kind == "docx":
        _write_docx(blocks, original, changes, out)
    elif kind == "xlsx":
        _write_xlsx(blocks, original, changes, out)
    elif kind == "csv":
        _write_csv(blocks, changes, out)
    elif kind == "pdf":
        _write_new_docx(blocks, changes, out)
    else:  # txt, md
        out.write_text("\n\n".join(apply_to_texts(blocks, changes)) + "\n", encoding="utf-8")
    return out
