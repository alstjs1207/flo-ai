export default () => ({
  port: parseInt(process.env.PORT, 10) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',

  database: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/flo-ai',
  },

  gcs: {
    projectId: process.env.GCS_PROJECT_ID,
    keyFilename: process.env.GCS_KEY_FILENAME,
    bucketName: process.env.GCS_BUCKET_NAME || 'flo-ai-documents',
  },

  storage: {
    enableRemoteStorage: process.env.ENABLE_REMOTE_STORAGE === 'true',
    localUploadPath: process.env.LOCAL_UPLOAD_PATH || './uploads',
  },

  cohere: {
    apiKey: process.env.COHERE_API_KEY,
    model: process.env.COHERE_MODEL || 'embed-multilingual-v3.0',
  },

  openai: {
    apiKey: process.env.OPENAI_API_KEY,
    model: process.env.OPENAI_MODEL || 'gpt-4-turbo-preview',
  },

  chunking: {
    chunkSize: parseInt(process.env.CHUNK_SIZE, 10) || 1000,
    chunkOverlap: parseInt(process.env.CHUNK_OVERLAP, 10) || 200,
  },

  search: {
    topK: parseInt(process.env.SEARCH_TOP_K, 10) || 5,
  },
});
