package in.copmap.backend.pdf;

import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import in.copmap.backend.operation.*;
import in.copmap.backend.patrol.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayOutputStream;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class PdfService {

    private final PatrolRepository patrolRepository;
    private final PatrolOfficerRepository patrolOfficerRepository;
    private final OperationRepository operationRepository;
    private final OperationOfficerRepository operationOfficerRepository;
    private final OperationCheckpointRepository checkpointRepository;

    // Render Instant in IST for human readability
    private static final DateTimeFormatter FMT =
            DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a 'IST'")
                    .withZone(ZoneId.of("Asia/Kolkata"));

    // ── PATROL PDFs ───────────────────────────────────────────────────────────

    public byte[] patrolPlan(UUID patrolId) {
        Patrol p = patrolRepository.findById(patrolId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patrol not found"));
        List<PatrolOfficer> officers = patrolOfficerRepository.findByPatrolId(patrolId);

        return build(doc -> {
            heading(doc, "PATROL DUTY ORDER");
            kv(doc, "Patrol Name", p.getName());
            kv(doc, "Station",     p.getStation().getName());
            kv(doc, "Status",      p.getStatus().name());
            kv(doc, "Scheduled",   fmt(p.getScheduledStart()) + "  →  " + fmt(p.getScheduledEnd()));
            kv(doc, "Created by",  p.getCreatedBy().getFullName());
            if (p.getNotes() != null) kv(doc, "Notes", p.getNotes());

            sectionTitle(doc, "Assigned Officers");
            officerTable(doc, officers);

            footer(doc, "This is the planned duty order. Actual times will be recorded on completion.");
        });
    }

    public byte[] patrolReport(UUID patrolId) {
        Patrol p = patrolRepository.findById(patrolId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patrol not found"));
        List<PatrolOfficer> officers = patrolOfficerRepository.findByPatrolId(patrolId);

        return build(doc -> {
            heading(doc, "PATROL COMPLETION REPORT");
            kv(doc, "Patrol Name",     p.getName());
            kv(doc, "Station",         p.getStation().getName());
            kv(doc, "Final Status",    p.getStatus().name());
            kv(doc, "Scheduled",       fmt(p.getScheduledStart()) + "  →  " + fmt(p.getScheduledEnd()));
            kv(doc, "Actually Ran",    fmt(p.getActualStart()) + "  →  " + fmt(p.getActualEnd()));
            kv(doc, "Created by",      p.getCreatedBy().getFullName());
            if (p.getNotes() != null) kv(doc, "Notes", p.getNotes());

            sectionTitle(doc, "Officers Who Participated");
            officerTable(doc, officers);

            footer(doc, "Report generated from CopMap on " + fmt(Instant.now()) + ".");
        });
    }

    // ── OPERATION PDFs (Bandobast / Nakabandi) ────────────────────────────────

    public byte[] operationPlan(UUID id) {
        Operation op = operationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Operation not found"));
        List<OperationOfficer> officers = operationOfficerRepository.findByOperationId(id);
        List<OperationCheckpoint> checkpoints = checkpointRepository.findByOperationId(id);

        return build(doc -> {
            heading(doc, op.getType() + " OPERATION PLAN");
            kv(doc, "Operation Name",  op.getName());
            kv(doc, "Type",            op.getType().name());
            kv(doc, "Station",         op.getStation().getName());
            kv(doc, "Status",          op.getStatus().name());
            kv(doc, "Scheduled",       fmt(op.getScheduledStart()) + "  →  " + fmt(op.getScheduledEnd()));
            if (op.getArea() != null)        kv(doc, "Area",        op.getArea());
            if (op.getDescription() != null) kv(doc, "Description", op.getDescription());
            kv(doc, "Created by",      op.getCreatedBy().getFullName());

            sectionTitle(doc, "Assigned Officers");
            operationOfficerTable(doc, officers);

            sectionTitle(doc, "Checkpoints");
            checkpointTable(doc, checkpoints);

            footer(doc, "This plan must be reviewed by all officers before deployment.");
        });
    }

    public byte[] operationReport(UUID id) {
        Operation op = operationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Operation not found"));
        List<OperationOfficer> officers = operationOfficerRepository.findByOperationId(id);
        List<OperationCheckpoint> checkpoints = checkpointRepository.findByOperationId(id);

        return build(doc -> {
            heading(doc, op.getType() + " OPERATION REPORT");
            kv(doc, "Operation Name",  op.getName());
            kv(doc, "Type",            op.getType().name());
            kv(doc, "Station",         op.getStation().getName());
            kv(doc, "Final Status",    op.getStatus().name());
            kv(doc, "Scheduled",       fmt(op.getScheduledStart()) + "  →  " + fmt(op.getScheduledEnd()));
            kv(doc, "Actually Ran",    fmt(op.getActualStart()) + "  →  " + fmt(op.getActualEnd()));
            if (op.getArea() != null) kv(doc, "Area", op.getArea());

            sectionTitle(doc, "Participating Officers");
            operationOfficerTable(doc, officers);

            sectionTitle(doc, "Checkpoints Manned");
            checkpointTable(doc, checkpoints);

            footer(doc, "Report generated from CopMap on " + fmt(Instant.now()) + ".");
        });
    }

    // ── PDF BUILD INFRASTRUCTURE ──────────────────────────────────────────────

    @FunctionalInterface
    private interface PdfContent { void write(Document doc) throws DocumentException; }

    private byte[] build(PdfContent content) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document doc = new Document(PageSize.A4, 50, 50, 50, 50);
        try {
            PdfWriter.getInstance(doc, out);
            doc.open();
            content.write(doc);
            doc.close();
            return out.toByteArray();
        } catch (DocumentException e) {
            log.error("PDF build failed", e);
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "PDF generation failed");
        }
    }

    private void heading(Document doc, String text) throws DocumentException {
        Paragraph title = new Paragraph(text, PdfStyles.title());
        title.setSpacingAfter(4);
        doc.add(title);
        Paragraph sub = new Paragraph("CopMap — Police Operations System", PdfStyles.small());
        sub.setSpacingAfter(20);
        doc.add(sub);
    }

    private void sectionTitle(Document doc, String text) throws DocumentException {
        Paragraph p = new Paragraph(text, PdfStyles.h2());
        p.setSpacingBefore(16);
        p.setSpacingAfter(8);
        doc.add(p);
    }

    private void kv(Document doc, String label, String value) throws DocumentException {
        Paragraph p = new Paragraph();
        p.add(new Chunk(label + ": ", PdfStyles.label()));
        p.add(new Chunk(value == null ? "—" : value, PdfStyles.body()));
        p.setSpacingAfter(4);
        doc.add(p);
    }

    private void officerTable(Document doc, List<PatrolOfficer> officers) throws DocumentException {
        if (officers.isEmpty()) { doc.add(new Paragraph("No officers assigned.", PdfStyles.small())); return; }
        PdfPTable t = new PdfPTable(new float[]{3f, 2f, 1.5f});
        t.setWidthPercentage(100);
        headerCell(t, "Officer"); headerCell(t, "Email"); headerCell(t, "Role");
        for (PatrolOfficer po : officers) {
            cell(t, po.getOfficer().getFullName());
            cell(t, nullSafe(po.getOfficer().getEmail()));
            cell(t, po.isLeader() ? "LEADER" : "MEMBER");
        }
        doc.add(t);
    }

    private void operationOfficerTable(Document doc, List<OperationOfficer> officers) throws DocumentException {
        if (officers.isEmpty()) { doc.add(new Paragraph("No officers assigned.", PdfStyles.small())); return; }
        PdfPTable t = new PdfPTable(new float[]{3f, 2f, 1.5f});
        t.setWidthPercentage(100);
        headerCell(t, "Officer"); headerCell(t, "Email"); headerCell(t, "Role");
        for (OperationOfficer oo : officers) {
            cell(t, oo.getOfficer().getFullName());
            cell(t, nullSafe(oo.getOfficer().getEmail()));
            cell(t, oo.isInCharge() ? "IN-CHARGE" : "OFFICER");
        }
        doc.add(t);
    }

    private void checkpointTable(Document doc, List<OperationCheckpoint> checkpoints) throws DocumentException {
        if (checkpoints.isEmpty()) { doc.add(new Paragraph("No checkpoints defined.", PdfStyles.small())); return; }
        PdfPTable t = new PdfPTable(new float[]{2f, 3f});
        t.setWidthPercentage(100);
        headerCell(t, "Checkpoint"); headerCell(t, "Location");
        for (OperationCheckpoint cp : checkpoints) {
            cell(t, cp.getName());
            cell(t, nullSafe(cp.getLocation()));
        }
        doc.add(t);
    }

    private void footer(Document doc, String text) throws DocumentException {
        Paragraph p = new Paragraph(text, PdfStyles.small());
        p.setSpacingBefore(24);
        doc.add(p);
    }

    private void headerCell(PdfPTable t, String text) {
        PdfPCell c = new PdfPCell(new Phrase(text, PdfStyles.label()));
        c.setBackgroundColor(PdfStyles.TABLE_HEADER);
        c.setPadding(6);
        c.setBorderColor(PdfStyles.MUTED);
        t.addCell(c);
    }

    private void cell(PdfPTable t, String text) {
        PdfPCell c = new PdfPCell(new Phrase(text, PdfStyles.body()));
        c.setPadding(6);
        c.setBorderColor(PdfStyles.MUTED);
        t.addCell(c);
    }

    private String fmt(Instant i) { return i == null ? "—" : FMT.format(i); }
    private String nullSafe(String s) { return s == null ? "—" : s; }
}
