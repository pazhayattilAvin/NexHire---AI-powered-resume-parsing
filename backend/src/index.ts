import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import authRoutes from "./routes/auth";
import resumesRoutes from "./routes/resumes";
import jobsRoutes from "./routes/jobs";
import fs from "fs";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

// Ensure uploads folder exists
if (!fs.existsSync("uploads")) {
  fs.mkdirSync("uploads");
}

// Main Routes
app.use("/api/auth", authRoutes);
app.use("/api/resumes", resumesRoutes);
app.use("/api/jobs", jobsRoutes);

app.get("/api/health", (req, res) => {
  res.json({ status: "OK", message: "NexHire API running" });
});

const PORT = parseInt(process.env.PORT || "5000", 10);
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server is running on http://0.0.0.0:${PORT}`);
});
