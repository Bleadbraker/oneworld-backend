const mongoose = require('mongoose');

const MigrationSchema = new mongoose.Schema({
  migrationId: { type: String, required: true, unique: true }, // e.g., 'OW-8472'
  clientName: String,
  stages: {
    portMapping: { status: { type: String, default: 'pending' }, completedAt: Date },
    unmounting: { status: { type: String, default: 'pending' }, completedAt: Date },
    packaging: { status: { type: String, default: 'pending' }, completedAt: Date },
    shifting: { status: { type: String, default: 'pending' }, startedAt: Date },
    destination: { status: { type: String, default: 'pending' }, completedAt: Date }
  },
  liveLocation: {
    lat: { type: Number, default: 0 },
    lng: { type: Number, default: 0 }
  }
});

module.exports = mongoose.model('Migration', MigrationSchema);