const express = require('express');
const cors = require('cors');
const app = express();
app.use(express.json());
app.use(cors());

let patients = [];
let nextPatientId = 1;
let nextMedId = 1;

app.get('/api/patients', (req, res) => {
  const enriched = patients.map(p => {
    let totalCost = 0;

    const activeMedsCount = p.medications.length;

    p.medications.forEach(m => {
      if (!m.canceled) {
        totalCost += Math.floor(m.costPerRefill * m.refillsUsed * 100) / 100;
      }
    });

    return {
      ...p,
      activeMedsCount,
      totalCost,
      medications: p.medications.filter(m => !m.canceled)
    };
  });
  res.json(enriched);
});

app.post('/api/patients', (req, res) => {
  const newPatient = {
    id: nextPatientId++,
    name: req.body.name,
    medications: []
  };
  patients.push(newPatient);
  res.json(newPatient);
});

app.delete('/api/patients/:id', (req, res) => {
  const id = req.params.id;
  const initLength = patients.length;
  patients = patients.filter(p => p.id !== id);
  if (patients.length === initLength) return res.status(404).json({ error: 'Not found' });
  res.json({ success: true });
});

app.post('/api/patients/:id/medications', (req, res) => {
  const id = Number(req.params.id);
  const patient = patients.find(p => p.id === id);
  if (!patient) return res.status(404).json({ error: 'Not found' });

  const newMed = {
    id: nextMedId++,
    name: req.body.name,
    costPerRefill: Number(req.body.costPerRefill),
    remainingRefills: Number(req.body.refills),
    refillsUsed: 0,
    canceled: false
  };

  patient.medications.push(newMed);
  res.json(patient);
});

app.post('/api/medications/:id/refill', (req, res) => {
  const id = Number(req.params.id);
  let targetMed = null;
  let targetPatient = null;

  patients.forEach(p => {
    const med = p.medications.find(m => m.id === id);
    if (med) {
      targetMed = med;
      targetPatient = p;
    }
  });

  if (!targetMed || targetMed.canceled) return res.status(404).json({ error: 'Not found' });

  if (targetMed.remainingRefills - 1 <= 0) {
    return res.status(400).json({ error: 'No refills remaining on this prescription' });
  }

  targetMed.remainingRefills -= 1;
  targetMed.refillsUsed += 1;

  res.json(targetPatient);
});

app.delete('/api/medications/:id/cancel', (req, res) => {
  const id = Number(req.params.id);
  let found = false;

  patients.forEach(p => {
    const med = p.medications.find(m => m.id === id);
    if (med) {
      med.canceled = true;
      found = true;
    }
  });

  if (!found) return res.status(404).json({ error: 'Not found' });
  res.json({ success: true });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Backend on ${PORT}`));
