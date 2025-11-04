import type { Express, Request } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import multer from "multer";
import path from "path";
import fs from "fs";

// Configure multer for file uploads
const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storageEngine = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + "-" + file.originalname);
  },
});

const upload = multer({ 
  storage: storageEngine,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Document routes
  app.post("/api/documents", isAuthenticated, upload.single("file"), async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);

      if (!user || user.role !== "creator") {
        return res.status(403).json({ message: "Only creators can create documents" });
      }

      if (!req.file) {
        return res.status(400).json({ message: "File is required" });
      }

      const { docName, docNumber, revisionNumber, duePeriod, preparerName, reasonForRevision } = req.body;

      // Create document
      const document = await storage.createDocument({
        docName,
        docNumber,
        revisionNumber: parseInt(revisionNumber) || 0,
        duePeriod: duePeriod || null,
        preparerName,
        reasonForRevision: reasonForRevision || null,
        creatorId: userId,
        status: "pending",
      });

      // Create initial version
      await storage.createDocumentVersion({
        documentId: document.id,
        versionNumber: 1,
        filePath: req.file.path,
        fileName: req.file.originalname,
        fileType: req.file.mimetype,
      });

      // Create activity log
      await storage.createActivityLog({
        documentId: document.id,
        userId,
        action: "created",
        newStatus: "pending",
      });

      // Notify all approvers of new document pending review
      const approvers = await storage.getUsersByRole("approver");
      for (const approver of approvers) {
        await storage.createNotification({
          userId: approver.id,
          documentId: document.id,
          message: `New document "${docName}" submitted by ${preparerName} requires your review`,
        });
      }

      res.json(document);
    } catch (error: any) {
      console.error("Error creating document:", error);
      res.status(500).json({ message: error.message || "Failed to create document" });
    }
  });

  app.get("/api/documents/my", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const documents = await storage.getDocumentsByCreator(userId);
      res.json(documents);
    } catch (error) {
      console.error("Error fetching documents:", error);
      res.status(500).json({ message: "Failed to fetch documents" });
    }
  });

  app.get("/api/documents/pending-review", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);

      if (!user || (user.role !== "approver" && user.role !== "issuer")) {
        return res.status(403).json({ message: "Access denied" });
      }

      const documents = user.role === "approver" 
        ? await storage.getPendingDocuments()
        : await storage.getAllDocuments();
      res.json(documents);
    } catch (error) {
      console.error("Error fetching documents:", error);
      res.status(500).json({ message: "Failed to fetch documents" });
    }
  });

  app.get("/api/documents/all", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);

      if (!user || user.role !== "issuer") {
        return res.status(403).json({ message: "Only issuers can view all documents" });
      }

      const documents = await storage.getAllDocuments();
      res.json(documents);
    } catch (error) {
      console.error("Error fetching documents:", error);
      res.status(500).json({ message: "Failed to fetch documents" });
    }
  });

  app.post("/api/documents/:id/approve", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);

      if (!user || user.role !== "approver") {
        return res.status(403).json({ message: "Only approvers can approve documents" });
      }

      const { id } = req.params;
      const { action, remarks, shareWithDepartments } = req.body;

      const document = await storage.getDocument(id);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      const newStatus = action === "approve" ? "approved" : "declined";
      const updatedDocument = await storage.updateDocumentStatus(
        id, 
        newStatus,
        shareWithDepartments
      );

      // Create activity log
      await storage.createActivityLog({
        documentId: id,
        userId,
        action,
        remarks: remarks || null,
        previousStatus: document.status,
        newStatus,
      });

      // Create notification for creator
      await storage.createNotification({
        userId: document.creatorId,
        documentId: id,
        message: `Your document "${document.docName}" has been ${newStatus}${remarks ? `: ${remarks}` : ''}`,
      });

      // If approved, notify all issuers
      if (action === "approve") {
        const issuers = await storage.getUsersByRole("issuer");
        for (const issuer of issuers) {
          await storage.createNotification({
            userId: issuer.id,
            documentId: id,
            message: `Document "${document.docName}" has been approved and is ready for issuance`,
          });
        }
      }

      res.json(updatedDocument);
    } catch (error: any) {
      console.error("Error approving document:", error);
      res.status(500).json({ message: error.message || "Failed to approve document" });
    }
  });

  app.post("/api/documents/:id/issue", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);

      if (!user || user.role !== "issuer") {
        return res.status(403).json({ message: "Only issuers can issue documents" });
      }

      const { id } = req.params;
      const { action, remarks } = req.body;

      const document = await storage.getDocument(id);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      const newStatus = action === "issue" ? "issued" : "declined";
      const updatedDocument = await storage.updateDocumentStatus(id, newStatus);

      // If issuing, update the latest version with control copy info
      if (action === "issue") {
        const latestVersion = await storage.getLatestDocumentVersion(id);
        if (latestVersion) {
          const controlCopyNumber = `CC-${userId}-${Date.now()}`;
          // Update version with control copy info - would need additional storage method
          // For now, this is logged in activity
        }
      }

      // Create activity log
      await storage.createActivityLog({
        documentId: id,
        userId,
        action,
        remarks: remarks || null,
        previousStatus: document.status,
        newStatus,
      });

      // Create notification for creator
      await storage.createNotification({
        userId: document.creatorId,
        documentId: id,
        message: `Your document "${document.docName}" has been ${newStatus}${remarks ? `: ${remarks}` : ''}`,
      });

      res.json(updatedDocument);
    } catch (error: any) {
      console.error("Error issuing document:", error);
      res.status(500).json({ message: error.message || "Failed to issue document" });
    }
  });

  // Notification routes
  app.get("/api/notifications", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const notifications = await storage.getUserNotifications(userId);
      res.json(notifications);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ message: "Failed to fetch notifications" });
    }
  });

  app.patch("/api/notifications/:id/read", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { id } = req.params;
      
      // Verify the notification belongs to the user
      const notifications = await storage.getUserNotifications(userId);
      const notification = notifications.find(n => n.id === id);
      
      if (!notification) {
        return res.status(404).json({ message: "Notification not found or access denied" });
      }
      
      await storage.markNotificationAsRead(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error marking notification as read:", error);
      res.status(500).json({ message: "Failed to mark notification as read" });
    }
  });

  // Activity log routes
  app.get("/api/activity-logs", isAuthenticated, async (_req: any, res) => {
    try {
      const logs = await storage.getActivityLogs();
      
      // Enrich logs with user and document details
      const enrichedLogs = await Promise.all(
        logs.map(async (log) => {
          const user = await storage.getUser(log.userId);
          const document = await storage.getDocument(log.documentId);
          return {
            ...log,
            user: user ? {
              email: user.email,
              firstName: user.firstName,
              lastName: user.lastName,
            } : null,
            document: document ? {
              docName: document.docName,
              docNumber: document.docNumber,
            } : null,
          };
        })
      );
      
      res.json(enrichedLogs);
    } catch (error) {
      console.error("Error fetching activity logs:", error);
      res.status(500).json({ message: "Failed to fetch activity logs" });
    }
  });

  app.get("/api/activity-logs/export", isAuthenticated, async (_req: any, res) => {
    try {
      const logs = await storage.getActivityLogs();
      
      // Simple CSV export (in production, use xlsx library)
      const csv = [
        ["Timestamp", "Document Name", "Doc Number", "User", "Action", "Status Change", "Remarks"].join(","),
        ...logs.map((log) => 
          [
            log.createdAt?.toISOString() || "",
            `"${log.documentId}"`,
            "",
            `"${log.userId}"`,
            log.action,
            log.previousStatus && log.newStatus ? `${log.previousStatus} → ${log.newStatus}` : "",
            `"${log.remarks || ""}"`,
          ].join(",")
        ),
      ].join("\n");

      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=activity-log.csv");
      res.send(csv);
    } catch (error) {
      console.error("Error exporting activity logs:", error);
      res.status(500).json({ message: "Failed to export activity logs" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
