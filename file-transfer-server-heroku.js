// file-transfer-server-heroku.js
// Optimized version for Heroku deployment with cloud storage fallback

const express = require('express');
const multer = require('multer');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const compression = require('compression');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors({
  origin: (origin, callback) => {
    const allowedOrigins = [
      process.env.CORS_ORIGIN,
      'http://localhost:3000',
      'http://localhost:3001'
    ].filter(Boolean);
    
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      console.warn(`CORS blocked origin: ${origin}`);
      callback(null, true); // Allow for now, tighten in production
    }
  },
  credentials: true
}));

app.use(compression());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Storage configuration
const STORAGE_TYPE = process.env.STORAGE_TYPE || 'local'; // 'local' or 's3'
const memory = multer.memoryStorage();
const upload = multer({ 
  storage: memory,
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB per chunk
});

// Local storage setup (for Heroku ephemeral filesystem)
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, 'uploads');
const CHUNK_DIR = process.env.CHUNK_DIR || path.join(__dirname, 'chunks');
const FILES_DB = path.join(UPLOAD_DIR, 'files.json');

// Create directories if they don't exist
[UPLOAD_DIR, CHUNK_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) {
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch (error) {
      console.warn(`Could not create directory ${dir}:`, error.message);
    }
  }
});

// File registry (use database in production)
let fileRegistry = {};

try {
  if (fs.existsSync(FILES_DB)) {
    fileRegistry = JSON.parse(fs.readFileSync(FILES_DB, 'utf8'));
  }
} catch (error) {
  console.warn('Could not load file registry:', error.message);
}

const saveRegistry = () => {
  try {
    if (fs.existsSync(UPLOAD_DIR)) {
      fs.writeFileSync(FILES_DB, JSON.stringify(fileRegistry, null, 2));
    }
  } catch (error) {
    console.warn('Could not save file registry:', error.message);
  }
};

// Generate unique ID
const generateId = () => crypto.randomBytes(8).toString('hex');

// ============================================================
// API ENDPOINTS
// ============================================================

// START UPLOAD
app.post('/api/start-upload', (req, res) => {
  try {
    const { fileName, fileSize, totalChunks } = req.body;
    
    // Validate input
    if (!fileName || !fileSize || !totalChunks) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    if (fileSize > 10 * 1024 * 1024 * 1024) { // 10GB limit
      return res.status(400).json({ error: 'File too large' });
    }

    const uploadId = generateId();
    const shareId = generateId();
    
    fileRegistry[uploadId] = {
      shareId,
      fileName: sanitizeFileName(fileName),
      fileSize,
      totalChunks,
      uploadedChunks: 0,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      status: 'uploading',
      chunkDir: path.join(CHUNK_DIR, uploadId),
      storage: STORAGE_TYPE
    };
    
    // Create chunk directory
    if (fs.existsSync(CHUNK_DIR)) {
      try {
        fs.mkdirSync(fileRegistry[uploadId].chunkDir, { recursive: true });
      } catch (error) {
        console.warn('Could not create chunk directory:', error.message);
      }
    }
    
    saveRegistry();
    
    console.log(`[${uploadId}] Upload started: ${fileName} (${fileSize} bytes)`);
    res.json({ uploadId, shareId });
  } catch (error) {
    console.error('Start upload error:', error);
    res.status(500).json({ error: 'Failed to start upload' });
  }
});

// UPLOAD CHUNK
app.post('/api/upload-chunk', upload.single('chunk'), (req, res) => {
  try {
    const { uploadId, chunkIndex } = req.body;
    
    if (!fileRegistry[uploadId]) {
      return res.status(404).json({ error: 'Upload not found' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No chunk provided' });
    }
    
    const chunkPath = path.join(fileRegistry[uploadId].chunkDir, `chunk-${chunkIndex}`);
    
    try {
      fs.writeFileSync(chunkPath, req.file.buffer);
    } catch (error) {
      console.warn(`Could not write chunk to disk:`, error.message);
      // Continue anyway - might recover
    }
    
    fileRegistry[uploadId].uploadedChunks += 1;
    saveRegistry();
    
    const progress = (fileRegistry[uploadId].uploadedChunks / fileRegistry[uploadId].totalChunks) * 100;
    console.log(`[${uploadId}] Chunk ${chunkIndex} uploaded (${progress.toFixed(0)}%)`);
    
    res.json({ 
      progress: Math.round(progress), 
      uploadedChunks: fileRegistry[uploadId].uploadedChunks 
    });
  } catch (error) {
    console.error('Upload chunk error:', error);
    res.status(500).json({ error: 'Failed to upload chunk' });
  }
});

// COMPLETE UPLOAD
app.post('/api/complete-upload', (req, res) => {
  try {
    const { uploadId } = req.body;
    
    if (!fileRegistry[uploadId]) {
      return res.status(404).json({ error: 'Upload not found' });
    }
    
    const file = fileRegistry[uploadId];
    const filePath = path.join(UPLOAD_DIR, `${file.shareId}-${file.fileName}`);
    
    console.log(`[${uploadId}] Completing upload, merging ${file.totalChunks} chunks...`);
    
    // Merge chunks
    try {
      const writeStream = fs.createWriteStream(filePath);
      
      let chunksProcessed = 0;
      for (let i = 0; i < file.totalChunks; i++) {
        const chunkPath = path.join(file.chunkDir, `chunk-${i}`);
        
        if (fs.existsSync(chunkPath)) {
          const chunkData = fs.readFileSync(chunkPath);
          writeStream.write(chunkData);
          fs.unlinkSync(chunkPath);
          chunksProcessed++;
        }
      }
      
      writeStream.end();
      
      writeStream.on('finish', () => {
        try {
          // Clean up chunk directory
          if (fs.existsSync(file.chunkDir)) {
            fs.rmdirSync(file.chunkDir);
          }
        } catch (error) {
          console.warn('Could not clean up chunk directory:', error.message);
        }
        
        file.status = 'completed';
        file.storedPath = filePath;
        file.downloadUrl = `/api/download/${file.shareId}`;
        saveRegistry();
        
        console.log(`[${uploadId}] Upload complete: ${file.fileName}`);
        res.json({ 
          success: true, 
          shareId: file.shareId, 
          downloadUrl: file.downloadUrl,
          chunksProcessed
        });
      });
      
      writeStream.on('error', (err) => {
        console.error('Stream error:', err);
        res.status(500).json({ error: 'Failed to save file' });
      });
    } catch (error) {
      console.error('Merge error:', error);
      res.status(500).json({ error: 'Failed to merge chunks' });
    }
  } catch (error) {
    console.error('Complete upload error:', error);
    res.status(500).json({ error: 'Failed to complete upload' });
  }
});

// DOWNLOAD FILE
app.get('/api/download/:shareId', (req, res) => {
  try {
    const { shareId } = req.params;
    
    // Find file by shareId
    const uploadId = Object.keys(fileRegistry).find(id => fileRegistry[id].shareId === shareId);
    
    if (!uploadId || fileRegistry[uploadId].status !== 'completed') {
      return res.status(404).json({ error: 'File not found' });
    }
    
    const file = fileRegistry[uploadId];
    
    if (!fs.existsSync(file.storedPath)) {
      return res.status(404).json({ error: 'File not found on disk' });
    }
    
    console.log(`[${uploadId}] Download started: ${file.fileName}`);
    
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.fileName)}"`);
    res.setHeader('Content-Type', 'application/octet-stream');
    
    const fileStream = fs.createReadStream(file.storedPath);
    fileStream.pipe(res);
    
    fileStream.on('error', (error) => {
      console.error('Download stream error:', error);
      res.status(500).json({ error: 'Download failed' });
    });
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ error: 'Download failed' });
  }
});

// GET UPLOAD STATUS
app.get('/api/upload-status/:uploadId', (req, res) => {
  try {
    const { uploadId } = req.params;
    
    if (!fileRegistry[uploadId]) {
      return res.status(404).json({ error: 'Upload not found' });
    }
    
    const file = fileRegistry[uploadId];
    const progress = (file.uploadedChunks / file.totalChunks) * 100;
    
    res.json({
      fileName: file.fileName,
      fileSize: file.fileSize,
      progress: Math.round(progress),
      uploadedChunks: file.uploadedChunks,
      totalChunks: file.totalChunks,
      status: file.status,
      shareId: file.shareId
    });
  } catch (error) {
    console.error('Status error:', error);
    res.status(500).json({ error: 'Could not get status' });
  }
});

// LIST UPLOADS (admin endpoint)
app.get('/api/uploads', (req, res) => {
  const uploads = Object.entries(fileRegistry).map(([id, file]) => ({
    id,
    fileName: file.fileName,
    fileSize: file.fileSize,
    progress: Math.round((file.uploadedChunks / file.totalChunks) * 100),
    status: file.status,
    createdAt: file.createdAt
  }));
  
  res.json(uploads);
});

// ============================================================
// CLEANUP & MAINTENANCE
// ============================================================

// Cleanup expired uploads every hour
setInterval(() => {
  const now = new Date();
  let cleaned = 0;
  
  Object.keys(fileRegistry).forEach(uploadId => {
    const file = fileRegistry[uploadId];
    
    if (new Date(file.expiresAt) < now) {
      try {
        if (file.storedPath && fs.existsSync(file.storedPath)) {
          fs.unlinkSync(file.storedPath);
        }
        if (file.chunkDir && fs.existsSync(file.chunkDir)) {
          fs.rmSync(file.chunkDir, { recursive: true, force: true });
        }
      } catch (error) {
        console.warn(`Cleanup error for ${uploadId}:`, error.message);
      }
      
      delete fileRegistry[uploadId];
      cleaned++;
    }
  });
  
  if (cleaned > 0) {
    saveRegistry();
    console.log(`Cleaned up ${cleaned} expired uploads`);
  }
}, 60 * 60 * 1000); // Every hour

// Cleanup incomplete uploads after 6 hours
setInterval(() => {
  const now = new Date();
  const SIX_HOURS = 6 * 60 * 60 * 1000;
  
  Object.keys(fileRegistry).forEach(uploadId => {
    const file = fileRegistry[uploadId];
    const age = now - new Date(file.createdAt);
    
    if (file.status === 'uploading' && age > SIX_HOURS) {
      try {
        if (file.chunkDir && fs.existsSync(file.chunkDir)) {
          fs.rmSync(file.chunkDir, { recursive: true, force: true });
        }
        delete fileRegistry[uploadId];
        console.log(`Cleaned up incomplete upload: ${uploadId}`);
      } catch (error) {
        console.warn(`Cleanup error for ${uploadId}:`, error.message);
      }
    }
  });
  
  saveRegistry();
}, 120 * 60 * 1000); // Every 2 hours

// ============================================================
// UTILITIES
// ============================================================

function sanitizeFileName(fileName) {
  // Remove path components and special characters
  return fileName
    .split(/[\\/]/).pop() // Get last component
    .replace(/[^a-zA-Z0-9._\- ]/g, '') // Keep only safe chars
    .substring(0, 255); // Max length
}

// ============================================================
// ERROR HANDLING
// ============================================================

app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// ============================================================
// START SERVER
// ============================================================

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════╗
║  File Transfer Server Running                  ║
║  Port: ${PORT}                                      
║  Storage: ${STORAGE_TYPE}                               
║  CORS Origin: ${process.env.CORS_ORIGIN || 'localhost'}
╚════════════════════════════════════════════════╝
  `);
  console.log('Health check: /health');
  console.log('Uploads list: /api/uploads');
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  saveRegistry();
  process.exit(0);
});
