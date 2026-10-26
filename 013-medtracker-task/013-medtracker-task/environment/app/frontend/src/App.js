import React, { useState, useEffect } from 'react';
import API_BASE from './api';

function App() {
  const [patients, setPatients] = useState([]);
  const [newPatientName, setNewPatientName] = useState('');
  const [medForms, setMedForms] = useState({});

  const fetchPatients = async () => {
    const res = await fetch(`${API_BASE}/api/patients`);
    setPatients(await res.json());
  };

  useEffect(() => { fetchPatients(); }, []);

  const createPatient = async (e) => {
    e.preventDefault();
    await fetch(`${API_BASE}/api/patients`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newPatientName })
    });
    setNewPatientName('');
    fetchPatients();
  };

  const deletePatient = async (id) => {
    await fetch(`${API_BASE}/api/patients/${id}`, { method: 'DELETE' });
    fetchPatients();
  };

  const addMedication = async (pId, e) => {
    e.preventDefault();
    const form = medForms[pId] || {};
    const res = await fetch(`${API_BASE}/api/patients/${pId}/medications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: form.name, costPerRefill: form.cost, refills: form.refills })
    });

    if (res.ok) {
      setMedForms({ ...medForms, [pId]: { name: '', cost: '', refills: '' } });
      fetchPatients();
    } else {
      const data = await res.json();
      alert(data.error);
    }
  };

  const refillMedication = async (mId) => {
    const res = await fetch(`${API_BASE}/api/medications/${mId}/refill`, { method: 'POST' });
    if (res.ok) {
      fetchPatients();
    } else {
      const err = await res.json();
      alert(err.error);
    }
  };

  const cancelMedication = async (mId) => {
    await fetch(`${API_BASE}/api/medications/${mId}/cancel`, { method: 'DELETE' });
  };

  const updateForm = (id, field, value) => {
    setMedForms(prev => ({ ...prev, [id]: { ...prev[id] || {}, [field]: value } }));
  };

  return (
    <div className="container">
      <div className="header">
        <h1 style={{margin: 0}}>MedTracker Provider Portal</h1>
        <form onSubmit={createPatient}>
          <input value={newPatientName} onChange={e => setNewPatientName(e.target.value)} placeholder="Patient Name" required style={{width: '200px'}} />
          <button type="submit" data-testid="create-patient-btn">Register Patient</button>
        </form>
      </div>

      {patients.map(p => (
        <div key={p.id} className="patient-card" data-testid={`patient-${p.id}`}>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start'}}>
            <div>
              <h2 className="patient-name" data-testid={`name-${p.id}`}>{p.name}</h2>
              <span className="stats-label" data-testid={`meds-count-${p.id}`}>
                Active Medications: <strong>{p.activeMedsCount}</strong> | Total Billed: <strong data-testid={`cost-${p.id}`}>${p.totalCost.toFixed(2)}</strong>
              </span>
            </div>
            <button className="btn-small btn-danger" onClick={() => deletePatient(p.id)} data-testid={`del-patient-${p.id}`}>Delete File</button>
          </div>

          <form onSubmit={(e) => addMedication(p.id, e)} style={{marginBottom: '20px', padding: '15px', background: '#f1f5f9', borderRadius: '6px', border: '1px solid #e2e8f0'}}>
            <input value={medForms[p.id]?.name || ''} onChange={e => updateForm(p.id, 'name', e.target.value)} placeholder="Medication Name" required style={{width: '200px'}} />
            <input value={medForms[p.id]?.cost || ''} onChange={e => updateForm(p.id, 'cost', e.target.value)} type="number" step="0.01" placeholder="Cost ($)" required style={{width: '90px'}} />
            <input value={medForms[p.id]?.refills || ''} onChange={e => updateForm(p.id, 'refills', e.target.value)} type="number" placeholder="Refills Allowed" required style={{width: '120px'}} />
            <button type="submit" data-testid={`add-med-btn-${p.id}`}>Add Script</button>
          </form>

          <div>
            <h4 style={{margin: '0 0 10px 0'}}>Prescriptions:</h4>
            {p.medications.length === 0 && <p style={{color: '#a0aec0', margin: 0, fontSize: '14px'}}>No active prescriptions.</p>}
            {p.medications.map(m => (
              <div key={m.id} className="med-row" data-testid={`med-${m.id}`}>
                <div>
                  <strong>{m.name}</strong>
                  <div style={{fontSize: '13px', color: '#718096', marginTop: '4px'}}>
                    Refills Remaining: {m.remainingRefills} | Billed: {m.refillsUsed} x ${m.costPerRefill.toFixed(2)}
                  </div>
                </div>
                <div>
                  <button className="btn-small btn-success" onClick={() => refillMedication(m.id)} data-testid={`refill-${m.id}`}>Process Refill</button>
                  <button className="btn-small btn-danger" onClick={() => cancelMedication(m.id)} data-testid={`cancel-${m.id}`}>Cancel Script</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default App;
