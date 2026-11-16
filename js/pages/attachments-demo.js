import { initAttachmentsPanel } from "../components/attachments-panel.js";
import { createDemoAttachmentService } from "../services/fake-upload-service.js";

const panel = document.querySelector("[data-attachments-panel]");
if (panel) initAttachmentsPanel(panel, { service: createDemoAttachmentService() });
