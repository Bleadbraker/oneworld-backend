const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const mongoose = require('mongoose'); 

const app = express();
app.use(cors());
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*", methods: ["GET", "POST"] } });

// =========================================================================
// 🛑 MONGODB ATLAS LINK 🛑
// We added process.env.MONGO_URI so Render can securely inject the database link, 
// but it will safely fall back to your hardcoded link if needed!
// =========================================================================
const MONGO_URL = process.env.MONGO_URI || "mongodb+srv://admin:Lw5pCbCvFdrf17cb@cluster0.lzntn08.mongodb.net/?appName=Cluster0";

// --- MONGODB CONNECTION WITH ERROR DETECTOR ---
mongoose.connect(MONGO_URL)
  .then(() => console.log('✅ SUCCESS! MongoDB is Connected and the Database is LIVE.'))
  .catch(err => {
      console.log('\n❌ MONGODB CONNECTION FAILED! Here is the exact error:');
      console.error(err.message);
      console.log('\n☝️ Check the error above. It usually means wrong password or IP is not 0.0.0.0/0\n');
  });

// --- DATABASE SCHEMA ---
const MigrationSchema = new mongoose.Schema({
  id: String,
  operationId: String,
  clientName: String,
  totalAllocatedHours: Number,
  totalHoursElapsed: Number,
  currentStageIndex: Number,
  stageProgress: Number,
  stages: Array,
  crew: Object
});
const Migration = mongoose.model('Migration', MigrationSchema);

// Default Template
const DEFAULT_STAGES = [
  { id: 'prep', label: 'Labeling & Documentation', hours: 2 },
  { id: 'unplugging', label: 'Unplugging Network & Power', hours: 6 },
  { id: 'unmounting', label: 'Unmounting Servers', hours: 10 },
  { id: 'packing', label: 'Packing (Servers/Desktop)', hours: 8 },
  { id: 'loading', label: 'Loading', hours: 4 },
  { id: 'docs', label: 'Transit Documentation', hours: 1 },
  { id: 'logistic', label: 'Logistic / Transit', hours: 2 },
  { id: 'unloading', label: 'Unloading', hours: 4 },
  { id: 'unpacking', label: 'Unpacking', hours: 5 },
  { id: 'mounting', label: 'Mounting', hours: 9 },
  { id: 'connecting', label: 'Server/Network Connective', hours: 12 },
  { id: 'dressing', label: 'Rack Dressing', hours: 4 },
  { id: 'signoff', label: 'SIGN OFF', hours: 0 }
];

const generateFreshJourney = (id) => ({
  id, operationId: id, clientName: "Tata Comm Migration", totalAllocatedHours: 67, totalHoursElapsed: 0, currentStageIndex: 0, stageProgress: 0,
  stages: JSON.parse(JSON.stringify(DEFAULT_STAGES)),
  crew: { networkEng: 2, serverEng: 1, managers: 4, labor: 20, drivers: 2 }
});

const broadcast = async (id) => {
  const doc = await Migration.findOne({ id });
  if (doc) io.to(id).emit('journey-updated', doc);
};

io.on('connection', (socket) => {
  socket.on('request-journey-state', async (id) => {
    socket.join(id);
    let doc = await Migration.findOne({ id });
    if (!doc) doc = await Migration.create(generateFreshJourney(id));
    socket.emit('journey-updated', doc);
  });

  socket.on('admin-update-meta', async ({ id, field, value }) => {
    await Migration.findOneAndUpdate({ id }, { [field]: value });
    broadcast(id);
  });

  socket.on('admin-update-crew', async ({ id, role, value }) => {
    const doc = await Migration.findOne({ id });
    if (doc) { doc.crew[role] = Number(value); await doc.save(); broadcast(id); }
  });

  socket.on('admin-update-stage-hours', async ({ id, stageIndex, newHours }) => {
    const doc = await Migration.findOne({ id });
    if (doc) { doc.stages[stageIndex].hours = Number(newHours); doc.markModified('stages'); await doc.save(); broadcast(id); }
  });

  socket.on('admin-update-progress', async ({ id, progress }) => {
    await Migration.findOneAndUpdate({ id }, { stageProgress: Number(progress) });
    broadcast(id);
  });

  socket.on('admin-next-stage', async (id) => {
    const doc = await Migration.findOne({ id });
    if (doc && doc.currentStageIndex < doc.stages.length - 1) {
      doc.currentStageIndex += 1; doc.stageProgress = 0; await doc.save(); broadcast(id);
    }
  });

  socket.on('admin-reset-journey', async (id) => {
    await Migration.findOneAndUpdate({ id }, generateFreshJourney(id), { overwrite: true });
    broadcast(id);
  });
});

// =========================================================================
// 🛑 DYNAMIC PORT FIX 🛑
// This tells the server to listen to whatever door Render assigns it, 
// but falls back to 5001 if you run it locally on your Mac!
// =========================================================================
const PORT = process.env.PORT || 5001;
server.listen(PORT, () => console.log(`🚀 Backend is LIVE on port ${PORT}`));