"""PDF receipt generation for Nexus."""
from datetime import datetime
from io import BytesIO

from fpdf import FPDF


class ReceiptPDF(FPDF):
    def header(self):
        self.set_font("Helvetica", "B", 18)
        self.cell(0, 10, "Nexus", align="C", new_x="LMARGIN", new_y="NEXT")
        self.set_font("Helvetica", "", 12)
        self.cell(0, 8, "Internet Cafe Receipt", align="C", new_x="LMARGIN", new_y="NEXT")
        self.ln(5)

    def footer(self):
        self.set_y(-15)
        self.set_font("Helvetica", "I", 8)
        self.cell(0, 10, f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M')}", align="C")


def generate_receipt(session, seat_name: str, customer_name: str, rate_per_minute: int):
    pdf = ReceiptPDF()
    pdf.add_page()
    pdf.set_font("Helvetica", "", 12)

    # Session info
    pdf.cell(0, 8, f"Seat: {seat_name}", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(0, 8, f"Customer: {customer_name or 'Walk-in'}", new_x="LMARGIN", new_y="NEXT")
    pdf.ln()

    pdf.set_font("Helvetica", "B", 12)
    pdf.cell(0, 8, "Session Details", new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Helvetica", "", 12)
    pdf.cell(0, 8, f"Start: {session.start_time}", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(0, 8, f"End: {session.end_time}", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(0, 8, f"Duration: {session.duration} seconds", new_x="LMARGIN", new_y="NEXT")
    pdf.cell(0, 8, f"Rate: ${rate_per_minute / 100:.2f} per minute", new_x="LMARGIN", new_y="NEXT")
    pdf.ln()

    pdf.set_font("Helvetica", "B", 14)
    pdf.cell(0, 10, f"Total: ${(session.cost or 0) / 100:.2f}", new_x="LMARGIN", new_y="NEXT")

    pdf_bytes = pdf.output(dest="S")
    return BytesIO(pdf_bytes)
