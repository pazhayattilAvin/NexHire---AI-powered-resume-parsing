/**
 * Lightweight, deterministic resume and job-description analysis.
 *
 * This runs locally so the application produces useful, source-based results
 * even when an external AI provider is not configured.
 */

export interface ParsedResume {
  skills: string[];
  education: string[];
  experience_years: number;
  certifications?: string[];
}

export interface ParsedJobDescription {
  mandatory_skills: string[];
  preferred_skills: string[];
  education_requirements: string[];
  experience_years: number;
}

export interface MatchResult {
  ats_score: number;
  matched_skills: string[];
  missing_skills: string[];
  partial_skills: string[];
  experience_score: number;
  education_score: number;
  recommendation: string;
}

type SkillDefinition = {
  name: string;
  aliases: string[];
  group?: string;
};

const SKILLS: SkillDefinition[] = [
  { name: "Python", aliases: ["python"] },
  { name: "Java", aliases: ["java"] },
  { name: "C#", aliases: ["c#", "csharp", "c sharp"] },
  { name: "C++", aliases: ["c++", "cpp", "c plus plus"] },
  { name: "JavaScript", aliases: ["javascript", "js"], group: "web" },
  { name: "TypeScript", aliases: ["typescript", "ts"], group: "web" },
  { name: "React", aliases: ["react", "react.js", "reactjs"], group: "frontend" },
  { name: "Angular", aliases: ["angular", "angularjs"], group: "frontend" },
  { name: "Vue.js", aliases: ["vue", "vue.js", "vuejs"], group: "frontend" },
  { name: "Node.js", aliases: ["node", "node.js", "nodejs"], group: "backend" },
  { name: "Express.js", aliases: ["express", "express.js", "expressjs"], group: "backend" },
  { name: "SQL", aliases: ["sql", "structured query language"], group: "database" },
  { name: "MySQL", aliases: ["mysql"], group: "database" },
  { name: "PostgreSQL", aliases: ["postgresql", "postgres"], group: "database" },
  { name: "MongoDB", aliases: ["mongodb", "mongo db"], group: "database" },
  { name: "Git", aliases: ["git", "github", "gitlab"], group: "version-control" },
  { name: "Docker", aliases: ["docker", "containerization"], group: "devops" },
  { name: "Kubernetes", aliases: ["kubernetes", "k8s"], group: "devops" },
  { name: "AWS", aliases: ["aws", "amazon web services"], group: "cloud" },
  { name: "Azure", aliases: ["azure", "microsoft azure"], group: "cloud" },
  { name: "Google Cloud", aliases: ["gcp", "google cloud", "google cloud platform"], group: "cloud" },
  { name: "Machine Learning", aliases: ["machine learning", "ml"], group: "machine-learning" },
  { name: "Deep Learning", aliases: ["deep learning", "neural networks"], group: "machine-learning" },
  { name: "TensorFlow", aliases: ["tensorflow", "tensor flow"], group: "machine-learning" },
  { name: "PyTorch", aliases: ["pytorch", "py torch"], group: "machine-learning" },
  { name: "scikit-learn", aliases: ["scikit-learn", "sklearn", "scikit learn"], group: "machine-learning" },
  { name: "Data Analysis", aliases: ["data analysis", "data analytics"], group: "data" },
  { name: "Pandas", aliases: ["pandas"], group: "data" },
  { name: "NumPy", aliases: ["numpy", "num py"], group: "data" },
  { name: "REST APIs", aliases: ["rest api", "restful", "rest APIs"], group: "api" },
  { name: "GraphQL", aliases: ["graphql"], group: "api" },
  { name: "Agile", aliases: ["agile", "scrum", "kanban"], group: "delivery" },
  { name: "Figma", aliases: ["figma"], group: "design" },
  { name: "Adobe XD", aliases: ["adobe xd", "xd"], group: "design" },
  { name: "Tableau", aliases: ["tableau"], group: "business-intelligence" },
  { name: "Power BI", aliases: ["power bi", "powerbi"], group: "business-intelligence" },
  { name: "Microsoft Excel", aliases: ["microsoft excel", "excel"], group: "business-intelligence" },
  { name: "Linux", aliases: ["linux", "unix"], group: "operating-system" },
  { name: "Jenkins", aliases: ["jenkins"], group: "devops" },
  { name: "CI/CD", aliases: ["ci/cd", "continuous integration", "continuous delivery"], group: "devops" },
];

const EDUCATION_PATTERNS: Array<[string, RegExp]> = [
  ["Ph.D.", /\b(ph\.?d|doctor of philosophy)\b/i],
  ["M.Tech", /\b(m\.?tech|master of technology)\b/i],
  ["M.S.", /\b(m\.?s\.?|master of science)\b/i],
  ["MBA", /\b(mba|master of business administration)\b/i],
  ["B.Tech", /\b(b\.?tech|bachelor of technology)\b/i],
  ["B.E.", /\b(b\.?e\.?|bachelor of engineering)\b/i],
  ["B.S.", /\b(b\.?s\.?|bachelor of science)\b/i],
  ["Bachelor's Degree", /\b(bachelor'?s degree|undergraduate degree)\b/i],
  ["Master's Degree", /\b(master'?s degree|postgraduate degree)\b/i],
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsAlias(text: string, alias: string): boolean {
  // Dotted aliases such as `react.js` may be followed by sentence punctuation.
  // Short aliases such as `js` keep a stricter boundary so they do not match
  // the `.js` portion of another technology name.
  const trailingBoundary = alias.includes(".") ? "[^a-z0-9+#]" : "[^a-z0-9+#.]";
  const pattern = new RegExp(`(^|[^a-z0-9+#.])${escapeRegExp(alias.toLowerCase())}(?=$|${trailingBoundary})`, "i");
  return pattern.test(text);
}

function extractSkills(text: string): string[] {
  // Remove sentence-ending periods while preserving periods that are part of
  // technology names (for example, `node.js`).
  const normalizedText = text.toLowerCase().replace(/([a-z0-9])\.(?=\s|$)/g, "$1 ");
  const catalogSkills = SKILLS
    .filter((skill) => skill.aliases.some((alias) => containsAlias(normalizedText, alias)))
    .map((skill) => skill.name);
  return [...new Set([...catalogSkills, ...extractSkillsFromSections(text)])];
}

function formatSkill(skill: string): string {
  return skill
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function extractSkillsFromSections(text: string): string[] {
  const sectionPattern = /(?:^|\n)\s*(?:(?:technical|core|required|preferred|must[- ]have|nice[- ]to[- ]have)\s+)?(?:skills?|technologies|tools|competencies|expertise)\s*[:\-]?\s*([\s\S]{0,700}?)(?=\n\s*(?:work\s+experience|professional\s+experience|employment|education|projects?|certifications?|achievements?|languages?|interests?|(?:required|preferred|must[- ]have|nice[- ]to[- ]have)\s+(?:skills?|technologies|tools|competencies|expertise))\b|$)/gi;
  const extracted: string[] = [];

  for (const match of text.matchAll(sectionPattern)) {
    const section = match[1] || "";
    for (const item of section.split(/[|,•·;\n]+/)) {
      const skill = item
        .replace(/^\s*[-–—]\s*/, "")
        .replace(/\b(proficient|expert|advanced|intermediate|beginner|skills?)\b/gi, "")
        .trim();

      if (skill.length >= 2 && skill.length <= 40 && skill.split(/\s+/).length <= 4 && !/[.!?]/.test(skill)) {
        extracted.push(formatSkill(skill));
      }
    }
  }

  return extracted;
}

function normalizeSkillName(skill: string): string {
  const lowerCaseSkill = skill.trim().toLowerCase();
  const catalogSkill = SKILLS.find((definition) => definition.aliases.some((alias) => alias.toLowerCase() === lowerCaseSkill) || definition.name.toLowerCase() === lowerCaseSkill);
  return catalogSkill?.name.toLowerCase() || lowerCaseSkill.replace(/[^a-z0-9+#.]/g, "");
}

function extractEducation(text: string): string[] {
  return EDUCATION_PATTERNS
    .filter(([, pattern]) => pattern.test(text))
    .map(([education]) => education);
}

function extractExperienceYears(text: string): number {
  const patterns = [
    /(?:over|more than|at least)?\s*(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)\s+(?:of\s+)?experience/gi,
    /experience\s*(?:of|:)?\s*(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)/gi,
  ];
  const matches = patterns.flatMap((pattern) => Array.from(text.matchAll(pattern), (match) => Number(match[1])));
  return matches.length ? Math.max(...matches) : 0;
}

function extractCertifications(text: string): string[] {
  const certifications = ["AWS Certified", "Azure Certified", "PMP", "Scrum Master", "Google Cloud Certified"];
  return certifications.filter((certification) => containsAlias(text.toLowerCase(), certification));
}

function hasRequirementSignal(line: string, signal: RegExp): boolean {
  return signal.test(line);
}

export const parseResumeText = async (text: string): Promise<ParsedResume> => ({
  skills: extractSkills(text),
  education: extractEducation(text),
  experience_years: extractExperienceYears(text),
  certifications: extractCertifications(text),
});

export const parseJobDescription = async (text: string): Promise<ParsedJobDescription> => {
  const lines = text.split(/[\r\n]+|(?<=[.!;])\s+/).filter(Boolean);
  const mandatory = new Set<string>();
  const preferred = new Set<string>();

  for (const line of lines) {
    const skills = extractSkills(line);
    const isPreferred = hasRequirementSignal(line, /\b(preferred|nice to have|bonus|plus|desired|optional)\b/i);
    const isMandatory = hasRequirementSignal(line, /\b(required|must have|mandatory|essential|minimum qualification)\b/i);

    for (const skill of skills) {
      if (isPreferred && !isMandatory) preferred.add(skill);
      else mandatory.add(skill);
    }
  }

  // A JD often lists skills without labels. Treat those as required rather than
  // silently excluding them from scoring.
  if (mandatory.size === 0 && preferred.size === 0) {
    extractSkills(text).forEach((skill) => mandatory.add(skill));
  }

  for (const skill of mandatory) preferred.delete(skill);

  return {
    mandatory_skills: [...mandatory],
    preferred_skills: [...preferred],
    education_requirements: extractEducation(text),
    experience_years: extractExperienceYears(text),
  };
};

function relatedSkills(requiredSkill: string, resumeSkills: string[]): string[] {
  const required = SKILLS.find((skill) => skill.name === requiredSkill);
  if (!required?.group) return [];
  return resumeSkills.filter((resumeSkill) => {
    const candidate = SKILLS.find((skill) => skill.name === resumeSkill);
    return candidate?.group === required.group && candidate?.name !== requiredSkill;
  });
}

function scoreExperience(candidateYears: number, requiredYears: number): number {
  if (requiredYears === 0) return 100;
  return Math.round(Math.min(candidateYears / requiredYears, 1) * 100);
}

function scoreEducation(candidateEducation: string[], requiredEducation: string[]): number {
  if (requiredEducation.length === 0) return 100;
  return requiredEducation.some((education) => candidateEducation.includes(education)) ? 100 : 0;
}

export const calculateMatch = async (
  resume: ParsedResume,
  job: ParsedJobDescription,
): Promise<MatchResult> => {
  const resumeSkills = [...new Set(resume.skills)];
  const normalizedResumeSkills = new Set(resumeSkills.map(normalizeSkillName));
  const mandatorySkills = [...new Set(job.mandatory_skills)];
  const preferredSkills = [...new Set(job.preferred_skills)].filter((skill) => !mandatorySkills.includes(skill));
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  const partialSkills: string[] = [];

  const classifySkill = (skill: string): number => {
    if (normalizedResumeSkills.has(normalizeSkillName(skill))) {
      matchedSkills.push(skill);
      return 1;
    }

    const related = relatedSkills(skill, resumeSkills);
    if (related.length) {
      partialSkills.push(`${skill} (related: ${related.join(", ")})`);
      return 0.5;
    }

    missingSkills.push(skill);
    return 0;
  };

  const mandatoryScore = mandatorySkills.length
    ? mandatorySkills.reduce((total, skill) => total + classifySkill(skill), 0) / mandatorySkills.length
    : 1;
  const preferredScore = preferredSkills.length
    ? preferredSkills.reduce((total, skill) => total + classifySkill(skill), 0) / preferredSkills.length
    : 1;
  const experienceScore = scoreExperience(resume.experience_years, job.experience_years);
  const educationScore = scoreEducation(resume.education, job.education_requirements);
  const atsScore = Math.round((mandatoryScore * 70) + (preferredScore * 15) + (experienceScore * 0.1) + (educationScore * 0.05));

  let recommendation = "Not recommended — key required skills are missing.";
  if (mandatoryScore >= 0.8 && atsScore >= 75) {
    recommendation = "Strong match — candidate meets most required skills and qualifications.";
  } else if (mandatoryScore >= 0.5 || atsScore >= 55) {
    recommendation = "Potential match — review the listed skill gaps before shortlisting.";
  }

  return {
    ats_score: atsScore,
    matched_skills: matchedSkills,
    missing_skills: missingSkills,
    partial_skills: partialSkills,
    experience_score: experienceScore,
    education_score: educationScore,
    recommendation,
  };
};
