package in.copmap.backend.pdf;

import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;

import java.awt.Color;

// Reusable fonts + colours so plan/report PDFs look consistent.
final class PdfStyles {
    private PdfStyles() {}

    static final Color BRAND = new Color(108, 71, 255);     // CopMap purple
    static final Color MUTED = new Color(102, 102, 102);
    static final Color TABLE_HEADER = new Color(244, 244, 247);

    static Font title()  { return FontFactory.getFont(FontFactory.HELVETICA_BOLD, 20, BRAND); }
    static Font h2()     { return FontFactory.getFont(FontFactory.HELVETICA_BOLD, 14, Color.BLACK); }
    static Font label()  { return FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, MUTED); }
    static Font body()   { return FontFactory.getFont(FontFactory.HELVETICA, 11, Color.BLACK); }
    static Font small()  { return FontFactory.getFont(FontFactory.HELVETICA, 9, MUTED); }
}
