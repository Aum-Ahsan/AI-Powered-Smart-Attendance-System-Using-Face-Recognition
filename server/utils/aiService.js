const axios = require('axios');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

async function extractEmbedding(imageBase64) {
    try {
        const response = await axios.post(`${AI_SERVICE_URL}/extract-embedding`, {
            image_base64: imageBase64
        }, {
            timeout: 30000
        });
        return response.data;
    } catch (error) {
        console.error('AI Service Error:', error.response?.data || error.message);
        throw new Error(error.response?.data?.detail || 'Face recognition service unavailable');
    }
}

async function verifyFace(imageBase64, storedEmbedding) {
    try {
        const response = await axios.post(`${AI_SERVICE_URL}/verify-face`, {
            image_base64: imageBase64,
            stored_embedding: storedEmbedding
        }, {
            timeout: 30000
        });
        return response.data;
    } catch (error) {
        console.error('AI Service Error:', error.response?.data || error.message);
        throw new Error(error.response?.data?.detail || 'Face verification service unavailable');
    }
}

module.exports = { extractEmbedding, verifyFace };
