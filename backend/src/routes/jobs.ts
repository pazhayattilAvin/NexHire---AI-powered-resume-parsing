import { Router } from "express";
import { PrismaClient } from "@prisma/client";
import { authenticate } from "../middleware/authMiddleware";
import { parseJobDescription, calculateMatch } from "../services/aiService";

const router = Router();
const prisma = new PrismaClient();

// HR: Create a job
router.post("/", authenticate, async (req: any, res: any) => {
  try {
    if (req.user.role !== "HR") {
      return res.status(403).json({ message: "Forbidden" });
    }

    const { title, description } = req.body;
    
    // Process text via AI to extract requirements
    const extractedData = await parseJobDescription(description);

    const job = await prisma.job.create({
      data: {
        hr_id: req.user.userId,
        title,
        description,
        extracted_requirements: JSON.stringify(extractedData),
      }
    });

    res.status(201).json(job);
  } catch (error) {
    console.error("Create job error:", error);
    res.status(500).json({ message: "Error creating job" });
  }
});

// Candidate & HR: Get Jobs
router.get("/", authenticate, async (req: any, res: any) => {
  try {
    const jobs = await prisma.job.findMany({
      orderBy: { created_at: 'desc' }
    });
    res.status(200).json(jobs);
  } catch (error) {
    res.status(500).json({ message: "Error fetching jobs" });
  }
});

// Candidate: Apply for a job
router.post("/:jobId/apply", authenticate, async (req: any, res: any) => {
  try {
    const { jobId } = req.params;
    const { resumeId } = req.body;
    const candidateId = req.user.userId;

    if (req.user.role !== "CANDIDATE") {
      return res.status(403).json({ message: "Forbidden" });
    }

    // Check if application exists
    const existing = await prisma.application.findFirst({
      where: { job_id: jobId, candidate_id: candidateId }
    });
    if (existing) {
      return res.status(400).json({ message: "Already applied" });
    }

    // Fetch job and resume details to calculate match
    const job = await prisma.job.findUnique({ where: { id: jobId }});
    const resume = await prisma.resume.findUnique({ where: { id: resumeId }});
    if (!job || !resume) {
      return res.status(404).json({ message: "Job or Resume not found" });
    }

    const jdParsed = JSON.parse(job.extracted_requirements);
    const resumeParsed = JSON.parse(resume.extracted_data);

    // Call matching engine
    const matchAnalysisResult = await calculateMatch(resumeParsed, jdParsed);

    // Create Application and MatchAnalysis transaction
    const application = await prisma.application.create({
      data: {
        candidate_id: candidateId,
        job_id: jobId,
        resume_id: resumeId,
        ats_score: matchAnalysisResult.ats_score,
        match_analysis: {
          create: {
            matched_skills: JSON.stringify(matchAnalysisResult.matched_skills),
            missing_skills: JSON.stringify(matchAnalysisResult.missing_skills),
            partial_skills: JSON.stringify(matchAnalysisResult.partial_skills),
            experience_score: matchAnalysisResult.experience_score,
            education_score: matchAnalysisResult.education_score,
            recommendation: matchAnalysisResult.recommendation
          }
        }
      },
      include: {
        match_analysis: true
      }
    });

    res.status(201).json({ message: "Applied successfully", application });
  } catch (error) {
    console.error("Apply error:", error);
    res.status(500).json({ message: "Error applying to job" });
  }
});

// HR: Get applications for a job
router.get("/:jobId/applications", authenticate, async (req: any, res: any) => {
  try {
    if (req.user.role !== "HR") {
      return res.status(403).json({ message: "Forbidden" });
    }

    const { jobId } = req.params;
    const applications = await prisma.application.findMany({
      where: { job_id: jobId },
      include: {
        candidate: { select: { name: true, email: true } },
        match_analysis: true,
      },
      orderBy: { ats_score: 'desc' }
    });
    
    res.status(200).json(applications);
  } catch (error) {
    res.status(500).json({ message: "Error fetching applications" });
  }
});

// HR: Update an application's recruitment status
router.patch("/applications/:applicationId/status", authenticate, async (req: any, res: any) => {
  try {
    if (req.user.role !== "HR") {
      return res.status(403).json({ message: "Forbidden" });
    }

    const { applicationId } = req.params;
    const { status } = req.body;
    const allowedStatuses = ["SHORTLISTED", "REJECTED"];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: "Status must be SHORTLISTED or REJECTED" });
    }

    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: { job: true },
    });

    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }

    if (application.job.hr_id !== req.user.userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const updatedApplication = await prisma.application.update({
      where: { id: applicationId },
      data: { status },
    });

    res.status(200).json(updatedApplication);
  } catch (error) {
    console.error("Update application status error:", error);
    res.status(500).json({ message: "Error updating application status" });
  }
});

// Candidate: Get my applications
router.get("/my-applications", authenticate, async (req: any, res: any) => {
  try {
    if (req.user.role !== "CANDIDATE") {
      return res.status(403).json({ message: "Forbidden" });
    }
    
    const applications = await prisma.application.findMany({
      where: { candidate_id: req.user.userId },
      include: {
        job: true,
        match_analysis: true,
      },
      orderBy: { applied_at: 'desc' }
    });

    res.status(200).json(applications);
  } catch (error) {
    res.status(500).json({ message: "Error fetching applications" });
  }
});

export default router;
