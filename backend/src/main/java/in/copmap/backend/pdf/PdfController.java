package in.copmap.backend.pdf;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class PdfController {

    private final PdfService pdfService;

    // GET /api/patrols/{id}/plan.pdf
    @GetMapping("/api/patrols/{id}/plan.pdf")
    public ResponseEntity<byte[]> patrolPlan(@PathVariable UUID id) {
        return pdf(pdfService.patrolPlan(id), "patrol-" + id + "-plan.pdf");
    }

    @GetMapping("/api/patrols/{id}/report.pdf")
    public ResponseEntity<byte[]> patrolReport(@PathVariable UUID id) {
        return pdf(pdfService.patrolReport(id), "patrol-" + id + "-report.pdf");
    }

    @GetMapping("/api/operations/{id}/plan.pdf")
    public ResponseEntity<byte[]> operationPlan(@PathVariable UUID id) {
        return pdf(pdfService.operationPlan(id), "operation-" + id + "-plan.pdf");
    }

    @GetMapping("/api/operations/{id}/report.pdf")
    public ResponseEntity<byte[]> operationReport(@PathVariable UUID id) {
        return pdf(pdfService.operationReport(id), "operation-" + id + "-report.pdf");
    }

    // Common response: PDF bytes + Content-Disposition so the browser downloads it
    private ResponseEntity<byte[]> pdf(byte[] bytes, String filename) {
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"" + filename + "\"")
                .body(bytes);
    }
}
