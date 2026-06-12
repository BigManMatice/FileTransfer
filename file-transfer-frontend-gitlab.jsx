import React, { useState, useRef, useEffect } from 'react';

export default function FileTransferApp() {
  const [mode, setMode] = useState('server');
  const [phase, setPhase] = useState('idle');
  const [file, setFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [shareLink, setShareLink] = useState('');
  const [uploadId, setUploadId] = useState('');
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);
  const dragRef = useRef(null);

  const CHUNK_SIZE = 1024 * 1024; // 1MB chunks
  
  // Get backend URL from environment or use default
  const SERVER_URL = process.env.REACT_APP_SERVER_URL || 'http://localhost:3001';

  // Check server health on mount
  useEffect(() => {
    checkServerHealth();
  }, []);

  const checkServerHealth = async () => {
    try {
      const response = await fetch(`${SERVER_URL}/health`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (!response.ok) {
        setError('Backend server is not responding');
      } else {
        setError('');
      }
    } catch (error) {
      setError(`Cannot connect to backend: ${error.message}. Make sure the backend is running.`);
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes, k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const handleFileSelect = (selectedFile) => {
    if (selectedFile) {
      setError('');
      setFile(selectedFile);
      setPhase('idle');
      setUploadProgress(0);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    dragRef.current?.classList.add('drag-active');
  };

  const handleDragLeave = () => {
    dragRef.current?.classList.remove('drag-active');
  };

  const handleDrop = (e) => {
    e.preventDefault();
    dragRef.current?.classList.remove('drag-active');
    if (e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const uploadToServer = async () => {
    if (!file) {
      setError('Please select a file first');
      return;
    }

    if (!SERVER_URL || SERVER_URL.includes('localhost')) {
      setError('Backend server not configured. Please set REACT_APP_SERVER_URL.');
      return;
    }

    setPhase('uploading');
    setError('');
    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);

    try {
      // Start upload
      const startRes = await fetch(`${SERVER_URL}/api/start-upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          fileSize: file.size,
          totalChunks
        })
      });

      if (!startRes.ok) {
        throw new Error(`Server error: ${startRes.statusText}`);
      }

      const { uploadId: newUploadId, shareId } = await startRes.json();
      setUploadId(newUploadId);

      // Upload chunks
      for (let i = 0; i < totalChunks; i++) {
        const start = i * CHUNK_SIZE;
        const end = Math.min(start + CHUNK_SIZE, file.size);
        const chunk = file.slice(start, end);

        const formData = new FormData();
        formData.append('chunk', chunk);
        formData.append('uploadId', newUploadId);
        formData.append('chunkIndex', i);

        const chunkRes = await fetch(`${SERVER_URL}/api/upload-chunk`, {
          method: 'POST',
          body: formData
        });

        if (!chunkRes.ok) {
          throw new Error(`Chunk ${i} upload failed: ${chunkRes.statusText}`);
        }

        setUploadProgress(Math.round(((i + 1) / totalChunks) * 100));
      }

      // Complete upload
      const completeRes = await fetch(`${SERVER_URL}/api/complete-upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uploadId: newUploadId })
      });

      if (!completeRes.ok) {
        throw new Error(`Failed to complete upload: ${completeRes.statusText}`);
      }

      const { downloadUrl } = await completeRes.json();
      setShareLink(`${SERVER_URL}${downloadUrl}`);
      setPhase('completed');
    } catch (error) {
      setError(`Upload failed: ${error.message}`);
      setPhase('idle');
      console.error('Upload error:', error);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(shareLink);
    alert('Share link copied to clipboard!');
  };

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto', padding: '2rem', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <h1 style={{ fontSize: '28px', fontWeight: 600, marginBottom: '0.5rem' }}>📁 File Transfer</h1>
      <p style={{ fontSize: '14px', color: '#666', marginBottom: '1.5rem' }}>Transfer large files between different networks</p>

      {/* Error Message */}
      {error && (
        <div style={{
          background: '#FCEBEB',
          border: '1px solid #F09595',
          borderRadius: '6px',
          padding: '1rem',
          marginBottom: '1.5rem',
          color: '#A32D2D',
          fontSize: '14px'
        }}>
          <strong>⚠️ Error:</strong> {error}
        </div>
      )}

      {phase === 'idle' && (
        <>
          {/* Mode Selection */}
          <div style={{ marginBottom: '1.5rem', display: 'flex', gap: '8px' }}>
            <button
              onClick={() => setMode('server')}
              style={{
                flex: 1,
                padding: '12px',
                border: `2px solid ${mode === 'server' ? '#185FA5' : '#ccc'}`,
                borderRadius: '6px',
                background: mode === 'server' ? '#E6F1FB' : 'white',
                color: mode === 'server' ? '#185FA5' : '#333',
                fontWeight: 500,
                cursor: 'pointer',
                fontSize: '14px',
                transition: 'all 0.2s'
              }}
            >
              ☁️ Server Transfer
            </button>
            <button
              onClick={() => setMode('p2p')}
              disabled
              style={{
                flex: 1,
                padding: '12px',
                border: `2px solid #ddd`,
                borderRadius: '6px',
                background: '#f5f5f5',
                color: '#999',
                fontWeight: 500,
                cursor: 'not-allowed',
                fontSize: '14px',
                opacity: 0.6
              }}
              title="P2P mode coming soon"
            >
              🔗 Direct P2P (Soon)
            </button>
          </div>

          {/* File Upload Area */}
          <div
            ref={dragRef}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            style={{
              border: '2px dashed #ccc',
              borderRadius: '8px',
              padding: '3rem 2rem',
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s',
              background: file ? '#f0f8ff' : 'white'
            }}
            className="file-drop-zone"
          >
            <input
              ref={fileInputRef}
              type="file"
              onChange={(e) => handleFileSelect(e.target.files?.[0])}
              style={{ display: 'none' }}
            />
            {file ? (
              <>
                <p style={{ margin: '0.5rem 0', fontWeight: 600, fontSize: '16px' }}>✓ {file.name}</p>
                <p style={{ margin: 0, color: '#666', fontSize: '14px' }}>{formatFileSize(file.size)}</p>
              </>
            ) : (
              <>
                <p style={{ margin: '0.5rem 0', fontWeight: 600, fontSize: '16px' }}>Drag files here or click to select</p>
                <p style={{ margin: 0, color: '#999', fontSize: '13px' }}>Maximum file size: 1GB+</p>
              </>
            )}
          </div>

          {file && (
            <button
              onClick={uploadToServer}
              style={{
                width: '100%',
                marginTop: '1.5rem',
                padding: '12px',
                background: '#185FA5',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                fontWeight: 600,
                cursor: 'pointer',
                fontSize: '16px',
                transition: 'all 0.2s'
              }}
              onMouseOver={(e) => e.target.style.background = '#0C447C'}
              onMouseOut={(e) => e.target.style.background = '#185FA5'}
            >
              Start Upload
            </button>
          )}
        </>
      )}

      {phase === 'uploading' && (
        <div>
          <p style={{ fontSize: '14px', color: '#666', marginBottom: '1rem' }}>
            Uploading to server...
          </p>
          <div style={{ width: '100%', height: '8px', background: '#e0e0e0', borderRadius: '4px', overflow: 'hidden', marginBottom: '1rem' }}>
            <div
              style={{
                height: '100%',
                width: uploadProgress + '%',
                background: '#4CAF50',
                transition: 'width 0.3s'
              }}
            ></div>
          </div>
          <p style={{ fontSize: '14px', fontWeight: 600, textAlign: 'center' }}>{uploadProgress}%</p>
        </div>
      )}

      {phase === 'completed' && (
        <div style={{ background: '#EAF3DE', padding: '1.5rem', borderRadius: '8px', border: '1px solid #97C459' }}>
          <p style={{ margin: '0 0 1rem', fontSize: '16px', fontWeight: 600, color: '#3B6D11' }}>✓ Upload Complete!</p>
          
          <p style={{ margin: '0 0 1rem', fontSize: '14px', color: '#3B6D11' }}>Share this link:</p>
          <div style={{ display: 'flex', gap: '8px', marginBottom: '1rem' }}>
            <input
              type="text"
              value={shareLink}
              readOnly
              style={{
                flex: 1,
                padding: '8px 12px',
                border: '1px solid #97C459',
                borderRadius: '4px',
                fontSize: '12px',
                fontFamily: 'monospace',
                background: 'white'
              }}
            />
            <button
              onClick={copyToClipboard}
              style={{
                padding: '8px 16px',
                background: '#3B6D11',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontWeight: 600
              }}
            >
              Copy
            </button>
          </div>
          <p style={{ margin: '0.5rem 0', fontSize: '12px', color: '#639922' }}>Link expires in 24 hours</p>

          <button
            onClick={() => {
              setPhase('idle');
              setFile(null);
              setUploadProgress(0);
              setShareLink('');
            }}
            style={{
              width: '100%',
              marginTop: '1rem',
              padding: '10px',
              background: '#3B6D11',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            Transfer Another File
          </button>
        </div>
      )}

      <div style={{ marginTop: '2rem', padding: '1rem', background: '#f9f9f9', borderRadius: '6px', fontSize: '12px', color: '#666' }}>
        <p style={{ margin: '0 0 0.5rem', fontWeight: 600 }}>📝 Features:</p>
        <ul style={{ margin: '0.5rem 0', paddingLeft: '1.5rem' }}>
          <li>Server transfers up to 1GB+</li>
          <li>Automatic 1MB chunking</li>
          <li>24-hour link expiration</li>
          <li>Real-time progress tracking</li>
          <li>Simple share links</li>
        </ul>
      </div>

      {process.env.NODE_ENV === 'development' && (
        <div style={{ marginTop: '1rem', padding: '0.5rem', background: '#eee', fontSize: '11px', borderRadius: '4px', fontFamily: 'monospace' }}>
          <p style={{ margin: 0 }}>Backend: {SERVER_URL}</p>
        </div>
      )}
    </div>
  );
}
