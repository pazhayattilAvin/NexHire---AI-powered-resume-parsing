import { Router } from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import { PDFParse } from "pdf-parse";
import { PrismaClient } from "@prisma/client";
import { authenticate } from "../middleware/authMiddleware";
import { calculateMatch, parseResumeText } from "../services/aiService";

const router = Router();
const prisma = new PrismaClient();
const upload = multer({
  dest: "uploads/",
  limits: { fileSize: 5 * 1024 * 1024 },
});

/** Extract actual text from a text-based PDF document. */
async function extractTextFromPdf(buffer: Buffer): Promise<string> {
  const parser = new PDFParse({ data: buffer });

  try {
    const result = await parser.getText();
    return result.text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  } finally {
    await parser.destroy();
  }
}

router.post("/upload", authenticate, upload.single("resume"), async (req: any, res: any) => {
  try {
    const userId = req.user.userId;
    const file = req.file;

    console.log("[Upload] Received file:", file?.originalname, "size:", file?.size);

    if (!file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    if (req.user.role !== "CANDIDATE") {
      fs.unlinkSync(file.path);
      return res.status(403).json({ message: "Only candidates can upload resumes" });
    }

    const extension = path.extname(file.originalname).toLowerCase();
    if (extension !== ".pdf" || !file.mimetype.includes("pdf")) {
      fs.unlinkSync(file.path);
      return res.status(400).json({ message: "Upload a text-based PDF resume. DOC and DOCX are not supported yet." });
    }

    const dataBuffer = fs.readFileSync(file.path);
    let textContent: string;
    try {
      textContent = await extractTextFromPdf(dataBuffer);
    } catch (error) {
      return res.status(400).json({
        message: "This file is not a readable PDF. Upload a valid text-based PDF resume.",
      });
    } finally {
      if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
    }

    console.log("[Upload] Extracted text length:", textContent.length);

    if (textContent.length < 40) {
      return res.status(400).json({
        message: "No readable text was found in this PDF. Upload a text-based PDF; scanned documents require OCR support.",
      });
    }

    const parsedData = await parseResumeText(textContent);
    console.log("[Upload] Parsed data:", parsedData);

    const resume = await prisma.resume.create({
      data: {
        candidate_id: userId,
        file_url: file.originalname || file.filename,
        extracted_data: JSON.stringify(parsedData),
        uploaded_at: new Date(),
      },
    });

    // A newly uploaded resume becomes the candidate's active resume. Refresh
    // every existing application so its ATS score and feedback reflect it.
    const applications = await prisma.application.findMany({
      where: { candidate_id: userId },
      include: { job: true },
    });

    const refreshedApplications = await Promise.all(
      applications.map(async (application) => ({
        application,
        match: await calculateMatch(
          parsedData,
          JSON.parse(application.job.extracted_requirements),
        ),
      })),
    );

    if (refreshedApplications.length > 0) {
      await prisma.$transaction(
        refreshedApplications.map(({ application, match }) =>
          prisma.application.update({
            where: { id: application.id },
            data: {
              resume_id: resume.id,
              ats_score: match.ats_score,
              match_analysis: {
                upsert: {
                  create: {
                    matched_skills: JSON.stringify(match.matched_skills),
                    missing_skills: JSON.stringify(match.missing_skills),
                    partial_skills: JSON.stringify(match.partial_skills),
                    experience_score: match.experience_score,
                    education_score: match.education_score,
                    recommendation: match.recommendation,
                  },
                  update: {
                    matched_skills: JSON.stringify(match.matched_skills),
                    missing_skills: JSON.stringify(match.missing_skills),
                    partial_skills: JSON.stringify(match.partial_skills),
                    experience_score: match.experience_score,
                    education_score: match.education_score,
                    recommendation: match.recommendation,
                  },
                },
              },
            },
          }),
        ),
      );
    }

    console.log("[Upload] Resume saved, id:", resume.id, "applications refreshed:", applications.length);
    res.status(201).json({
      message: "Resume uploaded, parsed, and application scores refreshed successfully",
      resume,
      refreshed_applications: applications.length,
    });
  } catch (error: any) {
    console.error("[Upload] Error:", error?.message || error);
    res.status(500).json({ message: "Error processing resume: " + (error?.message || "unknown") });
  }
});

router.get("/my-resumes", authenticate, async (req: any, res: any) => {
  try {
    const resumes = await prisma.resume.findMany({
      where: { candidate_id: req.user.userId },
      orderBy: { uploaded_at: "desc" },
    });
    res.status(200).json(resumes);
  } catch (error) {
    res.status(500).json({ message: "Error fetching resumes" });
  }
});

export default router;
