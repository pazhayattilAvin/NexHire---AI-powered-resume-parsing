import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { Upload, FileText, Briefcase, CheckCircle, AlertCircle, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const API_URL = 'http://localhost:5000/api';

export default function CandidateDashboard() {
  const [resumes, setResumes] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const token = localStorage.getItem('token');

  const authAxios = axios.create({
    headers: { Authorization: `Bearer ${token}` }
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [resResumes, resJobs, resApps] = await Promise.all([
        authAxios.get(`${API_URL}/resumes/my-resumes`),
        authAxios.get(`${API_URL}/jobs`),
        authAxios.get(`${API_URL}/jobs/my-applications`)
      ]);
      setResumes(resResumes.data);
      setJobs(resJobs.data);
      setApplications(resApps.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return;
    setLoading(true);
    const formData = new FormData();
    formData.append('resume', file);
    
    try {
      await authAxios.post(`${API_URL}/resumes/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      alert('Resume updated and ATS scores for your applied jobs recalculated!');
      fetchData();
      setFile(null);
    } catch (err) {
      alert('Upload failed');
    }
    setLoading(false);
  };

  const applyJob = async (jobId) => {
    if (!resumes.length) return alert('Please upload a resume first.');
    try {
      await authAxios.post(`${API_URL}/jobs/${jobId}/apply`, {
        resumeId: resumes[0].id
      });
      alert('Applied successfully!');
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || 'Error applying');
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  return (
    <div>
      <nav className="navbar">
        <div className="brand text-gradient">NexHire</div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <span style={{ fontWeight: 500 }}>Hello, {user.name}</span>
          <button className="btn btn-secondary" onClick={handleLogout}><LogOut size={16} style={{marginRight: '8px'}}/> Logout</button>
        </div>
      </nav>

      <div className="container grid" style={{ gridTemplateColumns: '1fr 2fr' }}>
        
        {/* Sidebar: Profile & Resumes */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          <motion.div className="glass-panel" style={{ padding: '2rem' }} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Upload size={20} className="text-gradient" /> Upload Resume</h2>
            <form onSubmit={handleUpload} style={{ marginTop: '1rem' }}>
              <input type="file" required onChange={e => setFile(e.target.files[0])} accept=".pdf,application/pdf" className="input-field" />
              <p className="text-muted" style={{ fontSize: '12px', marginTop: '0.5rem' }}>Upload a text-based PDF (maximum 5 MB).</p>
              <button type="submit" disabled={loading} className="btn btn-primary" style={{ width: '100%' }}>
                {loading ? 'Processing via AI...' : 'Upload & Parse'}
              </button>
            </form>
          </motion.div>

          <motion.div className="glass-panel" style={{ padding: '2rem' }} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><FileText size={20} className="text-gradient" /> My Profile</h2>
            {resumes.length > 0 ? (
              <div style={{ marginTop: '1rem' }}>
                <p><strong>Last Upload:</strong> {new Date(resumes[0].uploaded_at).toLocaleDateString()}</p>
                {resumes[0].extracted_data && (
                  <div style={{ marginTop: '1rem', background: 'rgba(0,0,0,0.2)', padding: '1rem', borderRadius: '8px' }}>
                    {(() => {
                      const data = JSON.parse(resumes[0].extracted_data);
                      return (
                        <>
                          <p><strong>Skills:</strong> {data.skills?.join(', ')}</p>
                          <p><strong>Experience:</strong> {data.experience_years} years</p>
                          <p><strong>Education:</strong> {data.education?.join(', ')}</p>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>
            ) : (
              <p style={{ marginTop: '1rem' }}>No resumes uploaded yet.</p>
            )}
          </motion.div>
        </div>

        {/* Main Content: Jobs & Applications */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          {/* Applications */}
          {applications.length > 0 && (
            <motion.div className="glass-panel" style={{ padding: '2rem' }} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><CheckCircle size={20} className="text-gradient" /> Application Tracker</h2>
              <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {applications.map(app => (
                  <div key={app.id} style={{ padding: '1.5rem', background: 'rgba(255,255,255,0.03)', borderRadius: '12px', border: '1px solid var(--panel-border)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <h3>{app.job.title}</h3>
                        <p>Status: <span className="badge badge-success">{app.status}</span></p>
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '24px', fontWeight: 800, color: app.ats_score > 75 ? 'var(--accent)' : 'var(--primary)' }}>
                          {app.ats_score}%
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>ATS Score</div>
                      </div>
                    </div>
                    {app.match_analysis && (
                      <div style={{ marginTop: '1rem' }}>
                        <p><strong>Feedback:</strong> {app.match_analysis.recommendation}</p>
                        <hr style={{ margin: '1rem 0', borderColor: 'var(--panel-border)' }} />
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', fontSize: '14px' }}>
                          <div>
                            <strong style={{ color: 'var(--accent)' }}>Matched Skills:</strong>
                            <p>{JSON.parse(app.match_analysis.matched_skills).join(', ')}</p>
                          </div>
                          <div>
                            <strong style={{ color: '#ef4444' }}>Missing Skills:</strong>
                            <p>{JSON.parse(app.match_analysis.missing_skills).join(', ')}</p>
                          </div>
                        </div>
                        {JSON.parse(app.match_analysis.partial_skills || '[]').length > 0 && (
                          <div style={{ marginTop: '1rem' }}>
                            <strong style={{ color: '#f59e0b' }}>Related Skills:</strong>
                            <p>{JSON.parse(app.match_analysis.partial_skills).join(', ')}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Job Board */}
          <motion.div className="glass-panel" style={{ padding: '2rem' }} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Briefcase size={20} className="text-gradient" /> Available Jobs</h2>
            <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {jobs.map(job => {
                const hasApplied = applications.some(a => a.job_id === job.id);
                return (
                  <div key={job.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', background: 'rgba(0,0,0,0.2)', borderRadius: '8px' }}>
                    <div>
                      <h3 style={{ fontSize: '16px' }}>{job.title}</h3>
                      <p style={{ fontSize: '14px' }}>Posted {new Date(job.created_at).toLocaleDateString()}</p>
                    </div>
                    <button 
                      className={`btn ${hasApplied ? 'btn-secondary' : 'btn-primary'}`} 
                      disabled={hasApplied}
                      onClick={() => applyJob(job.id)}
                    >
                      {hasApplied ? 'Applied' : 'Apply Now'}
                    </button>
                  </div>
                );
              })}
              {jobs.length === 0 && <p>No jobs posted yet.</p>}
            </div>
          </motion.div>

        </div>
      </div>
    </div>
  );
}
