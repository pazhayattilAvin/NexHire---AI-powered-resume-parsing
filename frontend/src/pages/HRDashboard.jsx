import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { PlusCircle, List, Users, LogOut, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const API_URL = 'http://localhost:5000/api';

export default function HRDashboard() {
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [applications, setApplications] = useState([]);
  
  const [showCreateMode, setShowCreateMode] = useState(false);
  const [jobForm, setJobForm] = useState({ title: '', description: '' });
  const [loading, setLoading] = useState(false);
  const [updatingApplicationId, setUpdatingApplicationId] = useState(null);

  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const token = localStorage.getItem('token');
  const authAxios = axios.create({ headers: { Authorization: `Bearer ${token}` } });

  useEffect(() => {
    fetchJobs();
  }, []);

  const fetchJobs = async () => {
    try {
      const res = await authAxios.get(`${API_URL}/jobs`);
      // Since backend doesn't filter HR jobs strictly for 'my jobs' currently in GET /jobs, 
      // we filter client-side just in case, or show all company jobs.
      const hrJobs = res.data.filter(j => j.hr_id === user.id);
      setJobs(hrJobs);
    } catch (err) {
      console.error(err);
    }
  };

  const loadApplications = async (jobId) => {
    setSelectedJobId(jobId);
    setShowCreateMode(false);
    try {
      const res = await authAxios.get(`${API_URL}/jobs/${jobId}/applications`);
      setApplications(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateJob = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authAxios.post(`${API_URL}/jobs`, jobForm);
      alert('Job Created and Requirements Extracted via AI!');
      setShowCreateMode(false);
      setJobForm({ title: '', description: '' });
      fetchJobs();
    } catch (err) {
      alert('Error creating job');
    }
    setLoading(false);
  };

  const updateApplicationStatus = async (applicationId, status) => {
    setUpdatingApplicationId(applicationId);
    try {
      await authAxios.patch(`${API_URL}/jobs/applications/${applicationId}/status`, { status });
      setApplications(currentApplications => currentApplications.map(application => (
        application.id === applicationId ? { ...application, status } : application
      )));
    } catch (err) {
      alert(err.response?.data?.message || 'Unable to update application status');
    }
    setUpdatingApplicationId(null);
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  return (
    <div>
      <nav className="navbar">
        <div className="brand text-gradient">NexHire HR</div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <span style={{ fontWeight: 500 }}>{user.name}</span>
          <button className="btn btn-secondary" onClick={handleLogout}><LogOut size={16} style={{marginRight: '8px'}}/> Logout</button>
        </div>
      </nav>

      <div className="container grid" style={{ gridTemplateColumns: '1fr 2fr' }}>
        
        {/* Sidebar: Jobs List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <motion.div className="glass-panel" style={{ padding: '2rem' }} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
            <button 
              className="btn btn-primary" 
              style={{ width: '100%', marginBottom: '1.5rem', display: 'flex', gap: '8px' }}
              onClick={() => setShowCreateMode(true)}
            >
              <PlusCircle size={20} /> Create New Job
            </button>
            <h2 style={{ fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem' }}>
              <List size={20} className="text-gradient" /> My Listings
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              {jobs.map(job => (
                <div 
                  key={job.id} 
                  onClick={() => loadApplications(job.id)}
                  style={{ 
                    padding: '1rem', 
                    background: selectedJobId === job.id ? 'rgba(59, 130, 246, 0.15)' : 'rgba(0,0,0,0.2)', 
                    border: selectedJobId === job.id ? '1px solid var(--primary)' : '1px solid var(--panel-border)',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  <h3 style={{ fontSize: '15px' }}>{job.title}</h3>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{new Date(job.created_at).toLocaleDateString()}</span>
                    <ChevronRight size={16} />
                  </div>
                </div>
              ))}
              {jobs.length === 0 && <p className="text-muted" style={{ fontSize: '14px' }}>No jobs created yet.</p>}
            </div>
          </motion.div>
        </div>

        {/* Main Content Area */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          <AnimatePresence mode='wait'>
            {showCreateMode && (
              <motion.div 
                key="create-mode"
                className="glass-panel" 
                style={{ padding: '2.5rem' }} 
                initial={{ opacity: 0, y: 20 }} 
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <h2 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <PlusCircle className="text-gradient"/> Post New Job
                </h2>
                <form onSubmit={handleCreateJob}>
                  <div className="form-group">
                    <label>Job Title</label>
                    <input 
                      type="text" 
                      className="input-field" 
                      required 
                      value={jobForm.title} 
                      onChange={e => setJobForm({...jobForm, title: e.target.value})} 
                      placeholder="e.g., AI/ML Engineer Intern"
                    />
                  </div>
                  <div className="form-group">
                    <label>Job Description / Requirements (Paste Text or JD contents)</label>
                    <textarea 
                      className="input-field" 
                      required 
                      rows={6}
                      value={jobForm.description} 
                      onChange={e => setJobForm({...jobForm, description: e.target.value})} 
                      placeholder="Paste the requirements here..."
                    />
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={loading}>
                    {loading ? 'AI Extracting Requirements...' : 'Create & Parse Job'}
                  </button>
                </form>
              </motion.div>
            )}

            {!showCreateMode && selectedJobId && (
              <motion.div 
                key="view-apps"
                className="glass-panel" 
                style={{ padding: '2rem' }} 
                initial={{ opacity: 0, y: 20 }} 
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                  <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Users className="text-gradient"/> Candidates Ranked
                  </h2>
                  <span className="badge">{applications.length} Applicants</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  {applications.map((app, index) => (
                    <div key={app.id} style={{ 
                      padding: '1.5rem', 
                      background: 'rgba(255,255,255,0.02)', 
                      border: '1px solid var(--panel-border)', 
                      borderRadius: '12px' 
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                            <h3 style={{ fontSize: '18px' }}>{app.candidate.name}</h3>
                            {index === 0 && app.ats_score > 80 && (
                              <span className="badge badge-success">Top Match</span>
                            )}
                          </div>
                          <p style={{ fontSize: '14px', marginTop: '0.2rem' }}>{app.candidate.email}</p>
                        </div>
                        <div style={{ textAlign: 'center' }}>
                          <div style={{ fontSize: '28px', fontWeight: 800, color: app.ats_score > 75 ? 'var(--accent)' : 'var(--primary)' }}>
                            {app.ats_score}%
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>ATS Score</div>
                        </div>
                      </div>

                      {app.match_analysis && (
                        <div style={{ marginTop: '1.5rem', paddingTop: '1.5rem', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                          <p style={{ marginBottom: '1rem' }}><strong>AI Insight:</strong> {app.match_analysis.recommendation}</p>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', fontSize: '14px' }}>
                            <div style={{ background: 'rgba(16, 185, 129, 0.05)', padding: '1rem', borderRadius: '8px' }}>
                              <strong style={{ color: 'var(--accent)', display: 'block', marginBottom: '0.5rem' }}>Matched Setup:</strong>
                              <p>{JSON.parse(app.match_analysis.matched_skills).join(', ')}</p>
                            </div>
                            <div style={{ background: 'rgba(239, 68, 68, 0.05)', padding: '1rem', borderRadius: '8px' }}>
                              <strong style={{ color: '#ef4444', display: 'block', marginBottom: '0.5rem' }}>Skill Gaps:</strong>
                              <p>{JSON.parse(app.match_analysis.missing_skills).join(', ')}</p>
                            </div>
                          </div>
                          {JSON.parse(app.match_analysis.partial_skills || '[]').length > 0 && (
                            <div style={{ marginTop: '1rem', background: 'rgba(245, 158, 11, 0.05)', padding: '1rem', borderRadius: '8px' }}>
                              <strong style={{ color: '#f59e0b', display: 'block', marginBottom: '0.5rem' }}>Related Experience:</strong>
                              <p>{JSON.parse(app.match_analysis.partial_skills).join(', ')}</p>
                            </div>
                          )}
                          
                          <div style={{ marginTop: '1.5rem', display: 'flex', gap: '1rem' }}>
                            <button
                              className="btn btn-primary"
                              style={{ flex: 1, background: 'var(--accent)', boxShadow: '0 4px 14px 0 rgba(16, 185, 129, 0.3)' }}
                              disabled={updatingApplicationId === app.id || app.status === 'SHORTLISTED'}
                              onClick={() => updateApplicationStatus(app.id, 'SHORTLISTED')}
                            >
                              {app.status === 'SHORTLISTED' ? 'Shortlisted' : 'Shortlist'}
                            </button>
                            <button
                              className="btn btn-secondary"
                              style={{ flex: 1, color: '#ef4444' }}
                              disabled={updatingApplicationId === app.id || app.status === 'REJECTED'}
                              onClick={() => updateApplicationStatus(app.id, 'REJECTED')}
                            >
                              {app.status === 'REJECTED' ? 'Rejected' : 'Reject'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                  {applications.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                      No applications received yet.
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {!showCreateMode && !selectedJobId && (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.5 }}>
                <p>Select a job from the sidebar to view applicants.</p>
              </div>
            )}
          </AnimatePresence>

        </div>
      </div>
    </div>
  );
}
