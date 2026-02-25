// src/App.js
import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './App.css';

const API = 'http://localhost:5000/api/appointments';
const STATUSES = ['Scheduled', 'In Progress', 'Completed', 'Cancelled'];

const emptyForm = {
  technician_name: '', customer_name: '', service_type: '',
  appointment_date: '', appointment_time: '', location: '',
  issue_description: '', status: 'Scheduled', service_charge: ''
};

function daysUntil(dateStr) {
  const today = new Date(); today.setHours(0,0,0,0);
  const appt  = new Date(dateStr); appt.setHours(0,0,0,0);
  return Math.round((appt - today) / (1000 * 60 * 60 * 24));
}

function DaysUntilBadge({ dateStr }) {
  const d = daysUntil(dateStr);
  const color = d < 0 ? '#e74c3c' : d === 0 ? '#f39c12' : '#27ae60';
  const label = d < 0 ? `${Math.abs(d)}d ago` : d === 0 ? 'Today' : `${d}d left`;
  return <span style={{ background: color, color:'#fff', padding:'2px 8px', borderRadius:'12px', fontSize:'12px', fontWeight:'bold' }}>{label}</span>;
}

function StatusBadge({ status }) {
  const colors = { 'Scheduled':'#3498db','In Progress':'#f39c12','Completed':'#27ae60','Cancelled':'#e74c3c' };
  return <span style={{ background: colors[status]||'#95a5a6', color:'#fff', padding:'2px 8px', borderRadius:'12px', fontSize:'12px' }}>{status}</span>;
}

export default function App() {
  const [appointments, setAppointments] = useState([]);
  const [showForm, setShowForm]         = useState(false);
  const [form, setForm]                 = useState(emptyForm);
  const [editId, setEditId]             = useState(null);
  const [deleteId, setDeleteId]         = useState(null);
  const [errors, setErrors]             = useState({});
  const [loading, setLoading]           = useState(false);

  const fetchAll = useCallback(async () => {
    try { const r = await axios.get(API); setAppointments(r.data); }
    catch { toast.error('Failed to load appointments'); }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  function validate() {
    const e = {};
    if (!form.technician_name.trim()) e.technician_name = 'Required';
    if (!form.customer_name.trim())   e.customer_name   = 'Required';
    if (!form.service_type.trim())    e.service_type    = 'Required';
    if (!form.location.trim())        e.location        = 'Required';
    if (!form.appointment_time)       e.appointment_time = 'Required';
    if (!form.appointment_date) {
      e.appointment_date = 'Required';
    } else {
      const today = new Date().toISOString().split('T')[0];
      if (form.appointment_date < today) e.appointment_date = 'Date cannot be in the past';
    }
    if (form.service_charge === '' || isNaN(form.service_charge)) {
      e.service_charge = 'Required, must be a number';
    } else if (Number(form.service_charge) < 0) {
      e.service_charge = 'Must be non-negative';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const payload = { ...form, service_charge: Number(form.service_charge) };
      if (editId) {
        await axios.put(`${API}/${editId}`, payload);
        toast.success('Appointment updated!');
      } else {
        await axios.post(API, payload);
        toast.success('Appointment created!');
      }
      closeForm(); fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Something went wrong');
    } finally { setLoading(false); }
  }

  async function handleDelete() {
    try {
      await axios.delete(`${API}/${deleteId}`);
      toast.success('Appointment deleted!');
      setDeleteId(null); fetchAll();
    } catch { toast.error('Failed to delete'); }
  }

  function openEdit(appt) {
    setForm({ ...appt, service_charge: appt.service_charge.toString() });
    setEditId(appt.appointment_id); setErrors({}); setShowForm(true);
  }

  function closeForm() {
    setForm(emptyForm); setEditId(null); setErrors({}); setShowForm(false);
  }

  const Field = ({ label, name, type='text', required, options }) => (
    <div className="field">
      <label>{label}{required && <span className="req"> *</span>}</label>
      {options ? (
        <select value={form[name]} onChange={e => setForm({...form,[name]:e.target.value})}>
          {options.map(o => <option key={o}>{o}</option>)}
        </select>
      ) : (
        <input type={type} value={form[name]}
          onChange={e => setForm({...form,[name]:e.target.value})}
          min={type==='date' ? new Date().toISOString().split('T')[0] : undefined} />
      )}
      {errors[name] && <span className="err">{errors[name]}</span>}
    </div>
  );

  return (
    <div className="app">
      <ToastContainer position="top-right" autoClose={3000} />

      {/* HEADER */}
      <header className="header">
        <div>
          <h1>🔧 Technician Appointment System</h1>
          <p>{appointments.length} appointment{appointments.length !== 1 ? 's' : ''} total</p>
        </div>
        <button className="btn-primary" onClick={() => { setShowForm(true); setEditId(null); setForm(emptyForm); }}>
          + New Appointment
        </button>
      </header>

      {/* TABLE */}
      <div className="table-wrap">
        {appointments.length === 0 ? (
          <div className="empty">No appointments yet. Click "New Appointment" to add one!</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>#</th><th>Technician</th><th>Customer</th><th>Service</th>
                <th>Date</th><th>Time</th><th>Days Until</th><th>Location</th>
                <th>Status</th><th>Charge (RM)</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {appointments.map((a, i) => (
                <tr key={a.appointment_id}>
                  <td>{i+1}</td>
                  <td><strong>{a.technician_name}</strong></td>
                  <td>{a.customer_name}</td>
                  <td>{a.service_type}</td>
                  <td>{a.appointment_date}</td>
                  <td>{a.appointment_time}</td>
                  <td><DaysUntilBadge dateStr={a.appointment_date} /></td>
                  <td>{a.location}</td>
                  <td><StatusBadge status={a.status} /></td>
                  <td>RM {Number(a.service_charge).toFixed(2)}</td>
                  <td>
                    <button className="btn-edit" onClick={() => openEdit(a)}>✏️ Edit</button>
                    <button className="btn-del" onClick={() => setDeleteId(a.appointment_id)}>🗑️ Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ADD / EDIT MODAL */}
      {showForm && (
        <div className="overlay" onClick={closeForm}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editId ? '✏️ Edit Appointment' : '➕ New Appointment'}</h2>
              <button className="close-btn" onClick={closeForm}>✕</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-grid">
                <Field label="Technician Name" name="technician_name" required />
                <Field label="Customer Name"   name="customer_name"   required />
                <Field label="Service Type"    name="service_type"    required />
                <Field label="Location"        name="location"        required />
                <Field label="Appointment Date" name="appointment_date" type="date" required />
                <Field label="Appointment Time" name="appointment_time" type="time" required />
                <Field label="Service Charge (RM)" name="service_charge" type="number" required />
                <Field label="Status" name="status" options={STATUSES} />
              </div>
              <div className="field full">
                <label>Issue Description</label>
                <textarea rows={3} value={form.issue_description}
                  onChange={e => setForm({...form, issue_description: e.target.value})}
                  placeholder="Optional description..." />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-cancel" onClick={closeForm}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? 'Saving...' : editId ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRM MODAL */}
      {deleteId && (
        <div className="overlay" onClick={() => setDeleteId(null)}>
          <div className="modal small" onClick={e => e.stopPropagation()}>
            <h2>⚠️ Confirm Delete</h2>
            <p>Are you sure you want to delete this appointment? This cannot be undone.</p>
            <div className="modal-footer">
              <button className="btn-cancel" onClick={() => setDeleteId(null)}>Cancel</button>
              <button className="btn-del-confirm" onClick={handleDelete}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}