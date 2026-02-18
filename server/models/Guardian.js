const mongoose = require('mongoose');

const GuardianSchema = new mongoose.Schema({
    student: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    name: {
        type: String,
        required: true
    },
    email: {
        type: String,
        required: true
    },
    phone: {
        type: String,
        required: true
    },
    relationship: {
        type: String,
        enum: ['parent', 'guardian', 'Parent', 'Guardian', 'Sibling', 'sibling'],
        default: 'parent'
    },
    optedIn: {
        type: Boolean,
        default: false
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Guardian', GuardianSchema);
