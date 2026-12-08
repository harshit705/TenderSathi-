"""
excel_formatter.py — Handles openpyxl styling to construct enterprise-grade spreadsheets.
Sets up frozen panes, filters, clickable underlined hyperlinks, auto-fitted widths,
zebra-striping, and a dark blue header theme.
"""
import pandas as pd
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
import logging
from datetime import datetime

from utils.url_helper import is_valid_url

logger = logging.getLogger("TenderSystem.ExcelFormatter")


def create_styled_excel(df: pd.DataFrame, excel_path: str):
    """
    Takes a pandas DataFrame, cleans up internal formatting columns, and creates
    a beautifully formatted enterprise-level Excel workbook with complete styling.
    """
    logger.info(f"Generating professional styled Excel spreadsheet: {excel_path}")

    # Create Workbook
    wb = Workbook()
    ws = wb.active
    ws.title = "Tenders"

    # Separate out numeric value for precise number formatting if needed
    numeric_values = {}
    if "_numeric_value" in df.columns:
        # Save indices and numeric values
        for i, val in enumerate(df["_numeric_value"]):
            if pd.notna(val) and val != "N/A":
                numeric_values[i + 2] = float(val) # rows start at 2
        df = df.drop(columns=["_numeric_value"])

    # Write headers
    headers = list(df.columns)
    ws.append(headers)

    # Write data
    for row in df.itertuples(index=False):
        ws.append(list(row))

    max_row = ws.max_row
    max_col = ws.max_column

    # Define Colors and Fonts
    header_fill = PatternFill(start_color="1F4E78", end_color="1F4E78", fill_type="solid")  # Enterprise Dark Blue
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")

    zebra_fill = PatternFill(start_color="F2F6FA", end_color="F2F6FA", fill_type="solid")   # Very light blue-gray
    white_fill = PatternFill(start_color="FFFFFF", end_color="FFFFFF", fill_type="solid")

    thin_border_side = Side(style="thin", color="D3D3D3") # Light grey border
    cell_border = Border(
        left=thin_border_side,
        right=thin_border_side,
        top=thin_border_side,
        bottom=thin_border_side
    )

    title_font = Font(name="Calibri", size=10, color="000000")
    bold_field_font = Font(name="Calibri", size=10, bold=True, color="000000")
    hyperlink_font = Font(name="Calibri", size=10, color="0563C1", underline="single")

    # Format Headers (Row 1)
    ws.row_dimensions[1].height = 28
    for col_idx in range(1, max_col + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = cell_border

    # Format Data Rows
    for row_idx in range(2, max_row + 1):
        ws.row_dimensions[row_idx].height = 22  # Give cells breathing room
        
        # Zebra striping
        row_fill = zebra_fill if row_idx % 2 == 0 else white_fill

        for col_idx in range(1, max_col + 1):
            cell = ws.cell(row=row_idx, column=col_idx)
            cell.fill = row_fill
            cell.border = cell_border
            cell.font = title_font
            
            # Default alignments
            col_name = headers[col_idx - 1]
            if col_name in ["publish_date", "closing_date", "opening_date", "scraped_at", "tender_category"]:
                cell.alignment = Alignment(horizontal="center", vertical="center")
            elif col_name in ["tender_value", "value", "emd"]:
                cell.alignment = Alignment(horizontal="right", vertical="center")
            else:
                cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)

            # Robust Date Parsing (handles DD-MM-YYYY, YYYY-MM-DD, etc.)
            if col_name in ["publish_date", "closing_date", "opening_date"]:
                if cell.value and isinstance(cell.value, str) and cell.value != "N/A":
                    parsed_date = None
                    val_str = cell.value.strip()
                    if val_str:
                        date_part = val_str.split()[0]
                        for fmt in ('%d-%m-%Y', '%Y-%m-%d', '%d-%b-%Y'):
                            try:
                                parsed_date = datetime.strptime(date_part, fmt)
                                break
                            except ValueError:
                                continue
                    if parsed_date:
                        cell.value = parsed_date
                        cell.number_format = 'YYYY-MM-DD'

            # Bold Tender ID and State
            if col_name in ["tender_id", "state"]:
                cell.font = bold_field_font

            # Apply numeric values to cell for proper formatting and calculations
            if col_name == "value" and row_idx in numeric_values:
                cell.value = numeric_values[row_idx]
                cell.number_format = '[$₹-3c09]#,##,##0.00'

            # Format Hyperlinks
            if col_name in ["pdf_link", "details_link", "details"] and cell.value and cell.value != "N/A":
                raw_url_string = str(cell.value)
                first_url = raw_url_string.replace(";", ",").split(",")[0].strip()
                
                if is_valid_url(first_url):
                    cell.hyperlink = first_url
                    cell.font = hyperlink_font

    # Freeze Header Row (panes are frozen below the specified cell, i.e., B2 freezes Row 1)
    ws.freeze_panes = "A2"

    # Enable Autofilters on all columns
    col_letter_max = get_column_letter(max_col)
    ws.auto_filter.ref = f"A1:{col_letter_max}{max_row}"

    # Auto Column Width Adjustment
    for col in ws.columns:
        max_len = 0
        col_letter = get_column_letter(col[0].column)
        col_name = headers[col[0].column - 1]

        # Preset typical custom column widths for highly polished layouts
        custom_widths = {
            "tender_id": 20,
            "state": 15,
            "department": 32,
            "title": 48,
            "publish_date": 16,
            "closing_date": 16,
            "opening_date": 16,
            "tender_value": 18,
            "value": 18,
            "emd": 16,
            "status": 22,
            "location": 26,
            "pdf_link": 28,
            "details_link": 28,
            "details": 28,
            "source_website": 22,
            "scraped_at": 18,
            "tender_category": 15
        }

        if col_name in custom_widths:
            ws.column_dimensions[col_letter].width = custom_widths[col_name]
        else:
            # Fallback dynamic measurement
            for cell in col:
                val_str = str(cell.value or "")
                if len(val_str) > max_len:
                    max_len = len(val_str)
            ws.column_dimensions[col_letter].width = min(max(max_len + 3, 12), 50)

    # Save to path or stream
    try:
        wb.save(excel_path)
        name = getattr(excel_path, "name", "MemoryStream") if not isinstance(excel_path, (str, Path)) else excel_path
        logger.info(f"Enterprise Excel file successfully saved and styled: {name}")
    except PermissionError:
        if isinstance(excel_path, (str, Path)):
            import os
            from pathlib import Path
            p = Path(excel_path)
            base, ext = os.path.splitext(str(p))
            fallback_path = f"{base}_1{ext}"
            logger.warning(f"File '{p.name}' is open in Excel and locked. Saving fallback styled copy to: {fallback_path}")
            print(f"⚠️ Warning: File '{p.name}' is open in Excel and locked.")
            print(f"   Saving fallback styled copy to: {fallback_path}")
            try:
                wb.save(fallback_path)
                logger.info(f"Fallback Enterprise Excel file successfully saved: {fallback_path}")
            except Exception as ex:
                logger.error(f"Failed to save fallback Excel workbook: {ex}", exc_info=True)
        else:
            logger.error("PermissionError while saving to stream.", exc_info=True)
    except Exception as e:
        logger.error(f"Error saving styled Excel workbook: {e}", exc_info=True)
        logger.error(f"Error saving styled Excel workbook: {e}", exc_info=True)
